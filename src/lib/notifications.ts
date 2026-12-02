import { prisma } from "./db";

type NotifyInput = {
  recipientProfileId: string;
  notificationType: string;
  title: string;
  message: string;
  bookingId?: string;
};

export async function notify(input: NotifyInput) {
  if (!input.recipientProfileId) return;
  await prisma.notification.create({ data: input });
}

// Recompute a booking's overall payment status and confirm it if the deposit requirement is met.
export async function recalcBookingPaymentStatus(bookingId: string, actorId?: string, remarks?: string) {
  const booking = await prisma.homestayBooking.findUnique({
    where: { id: bookingId },
    include: { payments: true, property: true },
  });
  if (!booking) return null;

  const verified = booking.payments
    .filter((p) => p.paymentStatus === "VERIFIED")
    .reduce((s, p) => s + p.paymentAmount, 0);

  let paymentStatus = "UNPAID";
  if (verified >= booking.totalAmount - 0.001) paymentStatus = "FULLY_PAID";
  else if (booking.requiredDeposit > 0 && verified >= booking.requiredDeposit - 0.001) paymentStatus = "DEPOSIT_PAID";
  else if (verified > 0) paymentStatus = "PARTIALLY_PAID";

  const hasPending = booking.payments.some((p) => p.paymentStatus === "SUBMITTED" || p.paymentStatus === "UNDER_REVIEW");
  if (hasPending && paymentStatus === "UNPAID") paymentStatus = "UNDER_REVIEW";

  // Confirm booking when required deposit reached (or no prepayment required) and booking is in a payable state
  let newStatus = booking.bookingStatus;
  if (
    paymentStatus === "FULLY_PAID" || paymentStatus === "DEPOSIT_PAID" ||
    (booking.requiredDeposit === 0 && (paymentStatus === "UNPAID" || paymentStatus === "PARTIALLY_PAID"))
  ) {
    if (["APPROVED", "UNDER_REVIEW"].includes(booking.bookingStatus)) {
      newStatus = "CONFIRMED";
    }
  } else if (hasPending && booking.bookingStatus === "APPROVED") {
    newStatus = "UNDER_REVIEW";
  }

  const updated = await prisma.homestayBooking.update({
    where: { id: bookingId },
    data: {
      paymentStatus,
      bookingStatus: newStatus,
    },
  });

  if (newStatus !== booking.bookingStatus) {
    await prisma.bookingStatusHistory.create({
      data: { bookingId, previousStatus: booking.bookingStatus, newStatus, changedBy: actorId ?? null, remarks },
    });
    // release nothing on confirm; availability stays. On reject/cancel/expire handled elsewhere.
  }
  return updated;
}
