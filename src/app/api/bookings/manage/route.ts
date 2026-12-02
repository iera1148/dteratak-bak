import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { addDays } from "@/lib/utils";
import { recalcBookingPaymentStatus } from "@/lib/notifications";
import { notify } from "@/lib/notifications";

// Owner actions on homestay bookings: approve, reject, verify payment, check-in/out, complete, cancel
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.bookingId || !body?.action) return jsonError("MISSING_FIELDS");

  const booking = await prisma.homestayBooking.findFirst({
    where: { id: String(body.bookingId), ownerId: user.id },
    include: { property: { include: { paymentSetting: true } }, payments: true },
  });
  if (!booking) return jsonError("NOT_FOUND", 404);

  const action = String(body.action);
  const now = new Date();

  switch (action) {
    case "APPROVE": {
      if (booking.bookingStatus !== "PENDING") return jsonError("INVALID_STATE", 409);
      // Prevent overlapping approvals (double-booking)
      const overlap = await prisma.availability.findFirst({
        where: {
          propertyId: booking.propertyId,
          status: { in: ["RESERVED", "CONFIRMED", "BLOCKED"] },
          startDate: { lt: booking.checkOutDate },
          endDate: { gt: booking.checkInDate },
        },
      });
      if (overlap) return jsonError("NOT_AVAILABLE", 409);

      const hours = booking.property.paymentSetting?.paymentDeadlineHours || 24;
      const deadline = new Date(now.getTime() + hours * 3600000);

      await prisma.$transaction(async (tx) => {
        await tx.homestayBooking.update({
          where: { id: booking.id },
          data: { bookingStatus: "APPROVED", paymentDeadline: deadline },
        });
        await tx.bookingStatusHistory.create({
          data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "APPROVED", changedBy: user.id, remarks: body.remarks || null },
        });
        // Temporarily reserve dates
        await tx.availability.create({
          data: { propertyId: booking.propertyId, bookingId: booking.id, startDate: booking.checkInDate, endDate: booking.checkOutDate, status: "RESERVED", expiresAt: deadline },
        });
      });
      return NextResponse.json({ ok: true });
    }

    case "REJECT": {
      if (!["PENDING"].includes(booking.bookingStatus)) return jsonError("INVALID_STATE", 409);
      await prisma.$transaction(async (tx) => {
        await tx.homestayBooking.update({
          where: { id: booking.id },
          data: { bookingStatus: "REJECTED", rejectionReason: String(body.remarks || "") },
        });
        await tx.bookingStatusHistory.create({
          data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "REJECTED", changedBy: user.id, remarks: body.remarks || null },
        });
        await tx.availability.deleteMany({ where: { bookingId: booking.id } });
      });
      return NextResponse.json({ ok: true });
    }

    case "VERIFY_PAYMENT": {
      const payment = await prisma.homestayPayment.findFirst({
        where: { id: String(body.paymentId), booking: { ownerId: user.id } },
      });
      if (!payment) return jsonError("NOT_FOUND", 404);
      if (payment.paymentStatus === "VERIFIED") return jsonError("ALREADY_VERIFIED", 409);

      await prisma.homestayPayment.update({
        where: { id: payment.id },
        data: { paymentStatus: "VERIFIED", verifiedBy: user.id, verifiedAt: now, verificationRemarks: body.remarks || null },
      });
      await recalcBookingPaymentStatus(booking.id, user.id, "Payment verified");
      return NextResponse.json({ ok: true });
    }

    case "REJECT_PAYMENT": {
      const payment = await prisma.homestayPayment.findFirst({
        where: { id: String(body.paymentId), booking: { ownerId: user.id } },
      });
      if (!payment) return jsonError("NOT_FOUND", 404);
      if (payment.paymentStatus === "VERIFIED") return jsonError("ALREADY_VERIFIED", 409);

      await prisma.homestayPayment.update({
        where: { id: payment.id },
        data: { paymentStatus: "REJECTED", verifiedBy: user.id, verifiedAt: now, verificationRemarks: body.remarks || null },
      });
      await recalcBookingPaymentStatus(booking.id, user.id, "Payment rejected");
      return NextResponse.json({ ok: true });
    }

    case "CHECK_IN": {
      if (booking.bookingStatus !== "CONFIRMED") return jsonError("INVALID_STATE", 409);
      await prisma.homestayBooking.update({ where: { id: booking.id }, data: { bookingStatus: "CHECKED_IN" } });
      await prisma.bookingStatusHistory.create({ data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "CHECKED_IN", changedBy: user.id } });
      return NextResponse.json({ ok: true });
    }

    case "CHECK_OUT": {
      if (booking.bookingStatus !== "CHECKED_IN") return jsonError("INVALID_STATE", 409);
      await prisma.homestayBooking.update({ where: { id: booking.id }, data: { bookingStatus: "CHECKED_OUT" } });
      await prisma.bookingStatusHistory.create({ data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "CHECKED_OUT", changedBy: user.id } });
      return NextResponse.json({ ok: true });
    }

    case "COMPLETE": {
      if (!["CHECKED_OUT", "CONFIRMED"].includes(booking.bookingStatus)) return jsonError("INVALID_STATE", 409);
      await prisma.homestayBooking.update({ where: { id: booking.id }, data: { bookingStatus: "COMPLETED" } });
      await prisma.bookingStatusHistory.create({ data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "COMPLETED", changedBy: user.id } });
      return NextResponse.json({ ok: true });
    }

    case "CANCEL": {
      if (!["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED"].includes(booking.bookingStatus)) return jsonError("INVALID_STATE", 409);
      await prisma.$transaction(async (tx) => {
        await tx.homestayBooking.update({ where: { id: booking.id }, data: { bookingStatus: "CANCELLED" } });
        await tx.bookingStatusHistory.create({ data: { bookingId: booking.id, previousStatus: booking.bookingStatus, newStatus: "CANCELLED", changedBy: user.id, remarks: body.remarks || null } });
        await tx.availability.deleteMany({ where: { bookingId: booking.id } });
      });
      if (body.refundAmount !== undefined && Number(body.refundAmount) > 0) {
        await prisma.bookingRefund.create({
          data: { bookingId: booking.id, refundAmount: Number(body.refundAmount), refundStatus: "PENDING", remarks: body.remarks || null },
        });
        await prisma.homestayBooking.update({ where: { id: booking.id }, data: { paymentStatus: "REFUND_PENDING" } });
      }
      return NextResponse.json({ ok: true });
    }

    case "UPDATE_REFUND": {
      const refund = await prisma.bookingRefund.findFirst({ where: { id: String(body.refundId), booking: { ownerId: user.id } } });
      if (!refund) return jsonError("NOT_FOUND", 404);
      await prisma.bookingRefund.update({
        where: { id: refund.id },
        data: { refundStatus: String(body.refundStatus), refundReference: body.refundReference || null, remarks: body.remarks || null, processedAt: String(body.refundStatus) === "REFUNDED" ? now : null },
      });
      if (String(body.refundStatus) === "REFUNDED") {
        await prisma.homestayBooking.update({ where: { id: booking.id }, data: { paymentStatus: "REFUNDED" } });
      }
      return NextResponse.json({ ok: true });
    }

    case "SAVE_CHECKIN_INSTRUCTIONS": {
      await prisma.homestayBooking.update({ where: { id: booking.id }, data: { checkInInstructions: String(body.remarks || "") } });
      return NextResponse.json({ ok: true });
    }

    default:
      return jsonError("INVALID_ACTION");
  }
}
