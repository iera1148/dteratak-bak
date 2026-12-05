import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { toCents, fromCents } from "@/lib/utils";

// GET: tenant's outstanding charges grouped by payment category (for the payment form dropdowns)
export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "TENANT") return jsonError("UNAUTHORIZED", 401);
  const tenancy = await prisma.tenancy.findFirst({
    where: { profileId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { property: { select: { propertyName: true } } },
  });
  if (!tenancy) return jsonError("NO_TENANCY", 404);

  const charges = await prisma.rentalCharge.findMany({
    where: { tenantId: tenancy.id, published: true, status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] } },
    include: { payments: { where: { status: "VERIFIED" }, select: { amount: true } } },
    orderBy: { dueDate: "asc" },
  });

  const open = charges.map((c) => {
    const paid = fromCents(c.payments.reduce((s, p) => s + toCents(p.amount), 0));
    return {
      id: c.id, category: c.category, description: c.description || null,
      billingPeriod: c.billingPeriod, amountDue: c.amountDue, paidSoFar: paid,
      outstanding: Math.max(0, Math.round((c.amountDue - paid) * 100) / 100),
      dueDate: c.dueDate.toISOString(), status: c.status,
      notes: c.notes || null, billDocPath: c.billDocPath || null,
    };
  }).filter((c) => c.outstanding > 0);

  return NextResponse.json({ tenancy: { propertyName: tenancy.property.propertyName, monthlyRent: tenancy.monthlyRent }, charges: open });
}
