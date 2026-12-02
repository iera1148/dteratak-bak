import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, validateUpload, RECEIPT_TYPES, MAX_RECEIPT_SIZE } from "@/lib/storage";
import { notify } from "@/lib/notifications";
import { rateLimit } from "@/lib/utils";

// Tenant submits rental payment (receipt upload)
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "TENANT") return jsonError("UNAUTHORIZED", 401);
  if (!await rateLimit(`tenantpay:${user.id}`, 10, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const tenancy = await prisma.tenancy.findFirst({
    where: { profileId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { property: true, owner: true },
  });
  if (!tenancy) return jsonError("NOT_FOUND", 404);

  const form = await req.formData();
  const rentalChargeId = String(form.get("rentalChargeId") || "") || null;
  const amount = Number(form.get("amount"));
  const paymentDate = new Date(String(form.get("paymentDate") || ""));
  const method = String(form.get("paymentMethod") || "");
  if (!amount || amount <= 0 || isNaN(paymentDate.getTime()) || !method) return jsonError("MISSING_FIELDS");

  // verify charge belongs to this tenancy
  let charge = null;
  if (rentalChargeId) {
    charge = await prisma.rentalCharge.findFirst({ where: { id: rentalChargeId, tenantId: tenancy.id } });
    if (!charge) return jsonError("NOT_FOUND", 404);
  }

  const file = form.get("receipt");
  let receiptPath: string | null = null;
  if (file instanceof File && file.size > 0) {
    const err = validateUpload({ size: file.size, type: file.type }, RECEIPT_TYPES, MAX_RECEIPT_SIZE);
    if (err) return jsonError(err, 400);
    const buf = Buffer.from(await file.arrayBuffer());
    receiptPath = await saveFile("rentalReceipts", file.name, buf);
  }

  const payment = await prisma.rentalPayment.create({
    data: {
      ownerId: tenancy.ownerId,
      tenantId: tenancy.id,
      propertyId: tenancy.propertyId,
      rentalChargeId,
      paymentMethod: method,
      amount,
      paymentDate,
      transactionReference: String(form.get("transactionReference") || "") || null,
      receiptStoragePath: receiptPath,
      remarks: String(form.get("remarks") || "") || null,
      status: "SUBMITTED",
    },
  });

  await notify({
    recipientProfileId: tenancy.ownerId,
    notificationType: "TENANT_PAYMENT_SUBMITTED",
    title: "Bayaran Penyewa / Tenant Payment",
    message: `${tenancy.property.propertyName}: RM${amount} (${user.fullName})`,
  });

  return NextResponse.json({ ok: true, paymentId: payment.id });
}

// Tenant replaces a rejected receipt (resubmission)
export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "TENANT") return jsonError("UNAUTHORIZED", 401);

  const form = await req.formData();
  const paymentId = String(form.get("paymentId") || "");
  const payment = await prisma.rentalPayment.findFirst({
    where: { id: paymentId, tenancy: { profileId: user.id } },
  });
  if (!payment) return jsonError("NOT_FOUND", 404);
  if (payment.status !== "REJECTED") return jsonError("INVALID_STATE", 409);

  const file = form.get("receipt");
  if (!(file instanceof File) || file.size === 0) return jsonError("NO_FILES");
  const err = validateUpload({ size: file.size, type: file.type }, RECEIPT_TYPES, MAX_RECEIPT_SIZE);
  if (err) return jsonError(err, 400);

  const buf = Buffer.from(await file.arrayBuffer());
  const receiptPath = await saveFile("rentalReceipts", file.name, buf);
  await prisma.rentalPayment.update({
    where: { id: payment.id },
    data: {
      receiptStoragePath: receiptPath,
      status: "SUBMITTED",
      paymentDate: new Date(String(form.get("paymentDate") || payment.paymentDate.toISOString())),
      transactionReference: String(form.get("transactionReference") || payment.transactionReference || "") || null,
      remarks: String(form.get("remarks") || payment.remarks || "") || null,
      ownerRemarks: null,
      verifiedBy: null,
      verifiedAt: null,
    },
  });
  return NextResponse.json({ ok: true });
}
