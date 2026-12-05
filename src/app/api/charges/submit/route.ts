import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { toCents } from "@/lib/utils";
import { saveFile, validateUpload, RECEIPT_TYPES, MAX_RECEIPT_SIZE } from "@/lib/storage";
import { notify } from "@/lib/notifications";
import { rateLimit } from "@/lib/utils";

// Tenant payment submission supporting: single charge, multiple charges, or unallocated "other" payment.
// Receipt → private storage; payment status SUBMITTED (owner verifies).
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "TENANT") return jsonError("UNAUTHORIZED", 401);
  if (!(await rateLimit(`chargepay:${user.id}`, 10, 60_000, prisma))) return jsonError("RATE_LIMITED", 429);

  const tenancy = await prisma.tenancy.findFirst({
    where: { profileId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { property: { select: { propertyName: true } }, owner: true },
  });
  if (!tenancy) return jsonError("NO_TENANCY", 404);

  const form = await req.formData();
  const chargeIds = String(form.get("chargeIds") || "").split(",").filter(Boolean); // multi-select
  const otherPurpose = String(form.get("otherPurpose") || "").trim();
  const otherDescription = String(form.get("otherDescription") || "").trim();
  const amount = Number(form.get("amount"));
  const paymentDate = new Date(String(form.get("paymentDate") || ""));
  const method = String(form.get("paymentMethod") || "");
  const transactionReference = String(form.get("transactionReference") || "") || null;
  const notes = String(form.get("notes") || "") || null;

  if (!amount || amount <= 0 || isNaN(paymentDate.getTime()) || !method) return jsonError("MISSING_FIELDS");

  const file = form.get("receipt");
  let receiptPath: string | null = null;
  if (file instanceof File && file.size > 0) {
    const err = validateUpload({ size: file.size, type: file.type }, RECEIPT_TYPES, MAX_RECEIPT_SIZE);
    if (err) return jsonError(err, 400);
    receiptPath = await saveFile("rentalReceipts", file.name, Buffer.from(await file.arrayBuffer()));
  }

  // Validate charges belong to this tenancy and compute their combined outstanding
  let charges: { id: string; outstandingCents: number }[] = [];
  if (chargeIds.length > 0) {
    const rows = await prisma.rentalCharge.findMany({
      where: { id: { in: chargeIds }, tenantId: tenancy.id, status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] }, published: true },
      include: { payments: { where: { status: "VERIFIED" }, select: { amount: true } } },
    });
    if (rows.length !== chargeIds.length) return jsonError("INVALID_CHARGES", 400);
    for (const c of rows) {
      const paid = c.payments.reduce((s, p) => s + toCents(p.amount), 0);
      const outstanding = Math.max(0, toCents(c.amountDue) - paid);
      if (outstanding <= 0) return jsonError("CHARGE_ALREADY_SETTLED", 400);
      charges.push({ id: c.id, outstandingCents: outstanding });
    }
    const totalOutstanding = charges.reduce((s, c) => s + c.outstandingCents, 0);
    if (toCents(amount) > totalOutstanding) return jsonError("AMOUNT_EXCEEDS_OUTSTANDING", 400);
  } else if (!otherPurpose) {
    return jsonError("MISSING_FIELDS"); // must select charges OR provide an other-payment purpose
  }

  const payment = await prisma.rentalPayment.create({
    data: {
      ownerId: tenancy.ownerId,
      tenantId: tenancy.id,
      propertyId: tenancy.propertyId,
      rentalChargeId: chargeIds.length === 1 ? chargeIds[0] : null, // multi-bill allocation tracked in PaymentAllocation
      paymentMethod: method,
      amount,
      paymentDate,
      transactionReference,
      receiptStoragePath: receiptPath,
      remarks:
        notes ||
        (chargeIds.length === 0 && otherPurpose ? `OTHER: ${otherPurpose}${otherDescription ? ` — ${otherDescription}` : ""}` : null),
      status: "SUBMITTED",
    },
  });

  // allocation rows for multi-bill payments (traceable, no double counting)
  if (chargeIds.length > 1) {
    for (const c of charges) {
      await prisma.paymentAllocation.create({ data: { paymentId: payment.id, rentalChargeId: c.id } }).catch(() => {});
    }
  }

  await notify({
    recipientProfileId: tenancy.ownerId,
    notificationType: "TENANT_PAYMENT_SUBMITTED",
    title: "Bayaran Penyewa / Tenant Payment",
    message: `${tenancy.property.propertyName}: RM${amount} (${user.fullName})${chargeIds.length > 1 ? ` — ${chargeIds.length} bills` : chargeIds.length === 0 ? ` — ${otherPurpose}` : ""}`,
  });

  return NextResponse.json({ ok: true, paymentId: payment.id });
}
