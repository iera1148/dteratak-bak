import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { addDays } from "@/lib/utils";
import { notify } from "@/lib/notifications";

// Tenancies management: list, update, end, generate monthly charges
export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const tenancies = await prisma.tenancy.findMany({
    where: { ownerId: user.id },
    include: {
      property: { select: { propertyName: true, id: true, images: { take: 1, orderBy: { displayOrder: "asc" } } } },
      tenant: { select: { fullName: true, email: true, phone: true } },
      rentalCharges: { orderBy: { dueDate: "desc" } },
      rentalPayments: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ tenancies });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.tenancyId || !body?.action) return jsonError("MISSING_FIELDS");

  const tenancy = await prisma.tenancy.findFirst({
    where: { id: String(body.tenancyId), ownerId: user.id },
    include: { property: true, tenant: true },
  });
  if (!tenancy) return jsonError("NOT_FOUND", 404);

  const action = String(body.action);

  if (action === "UPDATE") {
    const data: Record<string, unknown> = {};
    if (body.monthlyRent !== undefined) data.monthlyRent = Number(body.monthlyRent);
    if (body.paymentDueDay !== undefined) data.paymentDueDay = Math.min(28, Math.max(1, parseInt(body.paymentDueDay) || 1));
    if (body.roomOrUnit !== undefined) data.roomOrUnit = String(body.roomOrUnit);
    if (body.tenancyEnd !== undefined) data.tenancyEnd = body.tenancyEnd ? new Date(String(body.tenancyEnd)) : null;
    if (body.status && ["UPCOMING", "ACTIVE", "ENDED", "ARCHIVED"].includes(String(body.status))) data.status = String(body.status);
    await prisma.tenancy.update({ where: { id: tenancy.id }, data });
    return NextResponse.json({ ok: true });
  }

  if (action === "END") {
    const endDate = body.tenancyEnd ? new Date(String(body.tenancyEnd)) : new Date();
    await prisma.$transaction(async (tx) => {
      await tx.tenancy.update({
        where: { id: tenancy.id },
        data: { status: "ENDED", tenancyEnd: endDate },
      });
      await tx.property.update({ where: { id: tenancy.propertyId }, data: { status: "UNAVAILABLE" } });
      // stop future charge generation is implicit (GENERATE_CHARGES only bills to current month);
      // preserve outstanding balances and history as-is
      await tx.auditLog.create({
        data: { actorId: user.id, actionType: "TENANCY_ENDED", entityType: "tenancy", entityId: tenancy.id, metadata: JSON.stringify({ reason: body.reason || "", endDate: endDate.toISOString() }) },
      });
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "REMOVE_ACCESS") {
    // revoke dashboard access but preserve history: detach profile + end tenancy
    await prisma.$transaction(async (tx) => {
      await tx.tenancy.update({ where: { id: tenancy.id }, data: { status: "ENDED", profileId: null, tenancyEnd: body.tenancyEnd ? new Date(String(body.tenancyEnd)) : new Date() } });
      await tx.session.deleteMany({ where: { profileId: tenancy.profileId || "" } });
      await tx.auditLog.create({
        data: { actorId: user.id, actionType: "TENANT_ACCESS_REMOVED", entityType: "tenancy", entityId: tenancy.id },
      });
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "GENERATE_CHARGES") {
    // Idempotent generation of monthly rental charges from tenancyStart to current month
    const months = parseInt(body.months) || 3;
    const now = new Date();
    const created = [];
    let cursor = new Date(Date.UTC(tenancy.tenancyStart.getUTCFullYear(), tenancy.tenancyStart.getUTCMonth(), 1));
    const endCursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    while (cursor <= endCursor && created.length < 24) {
      const period = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
      const dueDay = Math.min(tenancy.paymentDueDay, new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0)).getUTCDate());
      const dueDate = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), dueDay));
      if (dueDate >= tenancy.tenancyStart) {
        const existing = await prisma.rentalCharge.findUnique({
          where: { tenantId_category_billingPeriod: { tenantId: tenancy.id, category: "RENT", billingPeriod: period } },
        });
        if (!existing) {
          const charge = await prisma.rentalCharge.create({
            data: {
              ownerId: user.id, tenantId: tenancy.id, propertyId: tenancy.propertyId,
              category: "RENT", billingPeriod: period, amountDue: tenancy.monthlyRent, dueDate,
              status: dueDate < new Date() ? "OVERDUE" : "PENDING",
            },
          });
          created.push(charge.id);
        }
      }
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
    }
    return NextResponse.json({ ok: true, created: created.length });
  }

  if (action === "ADD_CHARGE") {
    const category = String(body.category || "OTHER");
    if (!["RENT", "ELECTRICITY", "WATER", "INTERNET", "MAINTENANCE", "DEPOSIT", "OTHER"].includes(category)) return jsonError("INVALID_CATEGORY");
    const amount = Number(body.amountDue);
    const dueDate = new Date(String(body.dueDate || ""));
    if (!amount || amount <= 0 || isNaN(dueDate.getTime())) return jsonError("MISSING_FIELDS");
    const billingPeriod = String(body.billingPeriod || `${dueDate.getUTCFullYear()}-${String(dueDate.getUTCMonth() + 1).padStart(2, "0")}`);
    const existing = await prisma.rentalCharge.findUnique({
      where: { tenantId_category_billingPeriod: { tenantId: tenancy.id, category, billingPeriod } },
    });
    if (existing) return jsonError("ALREADY_EXISTS", 409);
    const charge = await prisma.rentalCharge.create({
      data: { ownerId: user.id, tenantId: tenancy.id, propertyId: tenancy.propertyId, category, billingPeriod, amountDue: amount, dueDate, status: dueDate < new Date() ? "OVERDUE" : "PENDING" },
    });
    return NextResponse.json({ ok: true, charge });
  }

  return jsonError("INVALID_ACTION");
}
