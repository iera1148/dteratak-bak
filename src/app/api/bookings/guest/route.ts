import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/api";
import { rateLimit } from "@/lib/utils";
import { saveFile, validateUpload, RECEIPT_TYPES, MAX_RECEIPT_SIZE } from "@/lib/storage";
import { notify, recalcBookingPaymentStatus } from "@/lib/notifications";

// Guest uploads payment receipt via secure tracking link (no account).
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!await rateLimit(`guestpay:${ip}`, 10, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const form = await req.formData();
  const bookingId = String(form.get("bookingId") || "");
  const booking = await prisma.homestayBooking.findUnique({ where: { id: bookingId }, include: { payments: true } });
  if (!booking) return jsonError("NOT_FOUND", 404);

  // only allow receipt upload for payable states
  if (!["APPROVED", "UNDER_REVIEW", "CONFIRMED"].includes(booking.bookingStatus)) {
    return jsonError("INVALID_STATE", 409);
  }

  const amount = Number(form.get("paymentAmount"));
  const paymentDate = new Date(String(form.get("paymentDate") || ""));
  const method = String(form.get("paymentMethod") || "");
  if (!amount || amount <= 0 || isNaN(paymentDate.getTime()) || !method) return jsonError("MISSING_FIELDS");

  const file = form.get("receipt");
  let receiptPath: string | null = null;
  if (file instanceof File && file.size > 0) {
    const err = validateUpload({ size: file.size, type: file.type }, RECEIPT_TYPES, MAX_RECEIPT_SIZE);
    if (err) return jsonError(err, 400);
    const buf = Buffer.from(await file.arrayBuffer());
    receiptPath = await saveFile("homestayReceipts", file.name, buf);
  }

  await prisma.homestayPayment.create({
    data: {
      bookingId: booking.id,
      paymentMethod: method,
      paymentAmount: amount,
      paymentDate,
      transactionReference: String(form.get("transactionReference") || "") || null,
      receiptStoragePath: receiptPath,
      remarks: String(form.get("remarks") || "") || null,
      paymentStatus: "SUBMITTED",
    },
  });

  await recalcBookingPaymentStatus(booking.id);
  await notify({
    recipientProfileId: booking.ownerId,
    bookingId: booking.id,
    notificationType: "RECEIPT_SUBMITTED",
    title: "Resit Diterima / Receipt Submitted",
    message: `${booking.bookingReference}: RM${amount}`,
  });

  return NextResponse.json({ ok: true });
}

// Guest cancellation request
export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.bookingId || !body?.cancellationReason) return jsonError("MISSING_FIELDS");
  const booking = await prisma.homestayBooking.findUnique({ where: { id: String(body.bookingId) } });
  if (!booking) return jsonError("NOT_FOUND", 404);
  if (!["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED"].includes(booking.bookingStatus)) {
    return jsonError("INVALID_STATE", 409);
  }
  const existing = await prisma.bookingCancellationRequest.findUnique({ where: { bookingId: booking.id } });
  if (existing && existing.requestStatus === "PENDING") return jsonError("ALREADY_REQUESTED", 409);

  if (existing) {
    await prisma.bookingCancellationRequest.update({
      where: { bookingId: booking.id },
      data: { cancellationReason: String(body.cancellationReason), requestStatus: "PENDING", requestedAt: new Date(), reviewedAt: null, ownerRemarks: null },
    });
  } else {
    await prisma.bookingCancellationRequest.create({
      data: { bookingId: booking.id, cancellationReason: String(body.cancellationReason) },
    });
  }
  await notify({
    recipientProfileId: booking.ownerId,
    bookingId: booking.id,
    notificationType: "CANCELLATION_REQUEST",
    title: "Permintaan Pembatalan / Cancellation Request",
    message: `${booking.bookingReference}`,
  });
  return NextResponse.json({ ok: true });
}
