import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { notify, } from "@/lib/notifications";
import { saveFile, validateUpload, RECEIPT_TYPES, MAX_RECEIPT_SIZE } from "@/lib/storage";
import { addMoney, fromCents, toCents } from "@/lib/utils";

// Rental payment verification (owner)
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.paymentId || !body?.action) return jsonError("MISSING_FIELDS");

  const payment = await prisma.rentalPayment.findFirst({
    where: { id: String(body.paymentId), ownerId: user.id },
    include: { rentalCharge: true, tenancy: { include: { tenant: true, property: true } } },
  });
  if (!payment) return jsonError("NOT_FOUND", 404);
  if (payment.status === "VERIFIED") return jsonError("ALREADY_VERIFIED", 409);

  const now = new Date();

  if (body.action === "VERIFY") {
    await prisma.$transaction(async (tx) => {
      await tx.rentalPayment.update({
        where: { id: payment.id },
        data: { status: "VERIFIED", verifiedBy: user.id, verifiedAt: now, ownerRemarks: body.remarks || null },
      });
      if (payment.rentalChargeId) {
        const charge = await tx.rentalCharge.findUnique({ where: { id: payment.rentalChargeId }, include: { payments: true } });
        if (charge) {
          const verifiedSum = charge.payments.filter((p) => p.status === "VERIFIED").reduce((s, p) => s + toCents(p.amount), 0);
          const status = verifiedSum >= toCents(charge.amountDue) ? "PAID" : "PARTIALLY_PAID";
          await tx.rentalCharge.update({ where: { id: charge.id }, data: { status } });
        }
      } else {
        // multi-bill payment: allocate verified amount across PaymentAllocation rows (in order, oldest due first)
        const allocations = await tx.paymentAllocation.findMany({ where: { paymentId: payment.id }, orderBy: { createdAt: "asc" } });
        let remaining = toCents(payment.amount);
        for (const a of allocations) {
          if (remaining <= 0) break;
          const c = await tx.rentalCharge.findUnique({ where: { id: a.rentalChargeId }, include: { payments: { where: { status: "VERIFIED" }, select: { amount: true } } } });
          if (!c || ["PAID", "CANCELLED"].includes(c.status)) continue;
          const paid = c.payments.reduce((s2, p) => s2 + toCents(p.amount), 0);
          const outstanding = toCents(c.amountDue) - paid;
          if (outstanding <= 0) continue;
          const applied = Math.min(remaining, outstanding);
          const newPaid = paid + applied;
          await tx.rentalCharge.update({
            where: { id: c.id },
            data: { status: newPaid >= toCents(c.amountDue) ? "PAID" : "PARTIALLY_PAID" },
          });
          remaining -= applied;
        }
      }
    });
    if (payment.tenantId) {
      const t = await prisma.tenancy.findUnique({ where: { id: payment.tenantId } });
      if (t?.profileId) {
        await notify({
          recipientProfileId: t.profileId,
          notificationType: "RENTAL_PAYMENT_VERIFIED",
          title: "Bayaran Disahkan / Payment Verified",
          message: `RM${payment.amount} - ${payment.tenancy.property?.propertyName || ""}`,
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "REJECT") {
    await prisma.rentalPayment.update({
      where: { id: payment.id },
      data: { status: "REJECTED", verifiedBy: user.id, verifiedAt: now, ownerRemarks: body.remarks || null },
    });
    if (payment.tenantId) {
      const t = await prisma.tenancy.findUnique({ where: { id: payment.tenantId } });
      if (t?.profileId) {
        await notify({
          recipientProfileId: t.profileId,
          notificationType: "RENTAL_PAYMENT_REJECTED",
          title: "Bayaran Ditolak / Payment Rejected",
          message: `RM${payment.amount} - ${body.remarks || ""}`,
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "RECORD_CASH") {
    // owner records cash received manually — marked verified immediately
    const amount = Number(body.amount);
    if (!amount || amount <= 0) return jsonError("MISSING_FIELDS");
    const cashPayment = await prisma.rentalPayment.create({
      data: {
        ownerId: user.id,
        tenantId: payment.tenantId,
        propertyId: payment.propertyId,
        rentalChargeId: payment.rentalChargeId,
        paymentMethod: "CASH",
        amount,
        paymentDate: now,
        status: "VERIFIED",
        verifiedBy: user.id,
        verifiedAt: now,
        ownerRemarks: body.remarks || "Cash recorded by owner",
      },
    });
    if (payment.rentalChargeId) {
      const charge = await prisma.rentalCharge.findUnique({ where: { id: payment.rentalChargeId }, include: { payments: true } });
      if (charge) {
        const verifiedSum = charge.payments.filter((p) => p.status === "VERIFIED").reduce((s, p) => s + toCents(p.amount), 0);
        await prisma.rentalCharge.update({
          where: { id: charge.id },
          data: { status: verifiedSum >= toCents(charge.amountDue) ? "PAID" : "PARTIALLY_PAID" },
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  return jsonError("INVALID_ACTION");
}
