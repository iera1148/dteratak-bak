import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { notify } from "@/lib/notifications";

// Owner reviews a guest cancellation request
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.bookingId || !body?.decision) return jsonError("MISSING_FIELDS");

  const booking = await prisma.homestayBooking.findFirst({
    where: { id: String(body.bookingId), ownerId: user.id },
    include: { cancellationRequest: true, payments: true },
  });
  if (!booking?.cancellationRequest) return jsonError("NOT_FOUND", 404);
  if (booking.cancellationRequest.requestStatus !== "PENDING") return jsonError("INVALID_STATE", 409);

  const now = new Date();
  if (body.decision === "APPROVE") {
    await prisma.$transaction(async (tx) => {
      await tx.bookingCancellationRequest.update({
        where: { bookingId: booking.id },
        data: { requestStatus: "APPROVED", reviewedAt: now, ownerRemarks: body.remarks || null },
      });
      await tx.homestayBooking.update({ where: { id: booking.id }, data: { bookingStatus: "CANCELLED" } });
      await tx.bookingStatusHistory.create({
        data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "CANCELLED", changedBy: user.id, remarks: "Cancellation approved" },
      });
      await tx.availability.deleteMany({ where: { bookingId: booking.id } });
    });

    const verified = booking.payments.filter((p) => p.paymentStatus === "VERIFIED").reduce((s, p) => s + p.paymentAmount, 0);
    if (verified > 0) {
      await prisma.bookingRefund.create({
        data: { bookingId: booking.id, refundAmount: verified, refundStatus: "PENDING", remarks: "Refund pending after cancellation" },
      });
      await prisma.homestayBooking.update({ where: { id: booking.id }, data: { paymentStatus: "REFUND_PENDING" } });
    }
  } else {
    await prisma.bookingCancellationRequest.update({
      where: { bookingId: booking.id },
      data: { requestStatus: "REJECTED", reviewedAt: now, ownerRemarks: body.remarks || null },
    });
  }
  return NextResponse.json({ ok: true });
}
