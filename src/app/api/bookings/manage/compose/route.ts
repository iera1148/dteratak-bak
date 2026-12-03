import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { toCents, fromCents } from "@/lib/utils";
import { buildMessage, commSubject, COMM_TYPES, type CommType, type MessageBooking, type Lang } from "@/lib/booking-messages";

// Generate a complete booking communication message from live database values.
// Raw booking access tokens are never returned or stored — messages link to the
// secure reference-based lookup page.
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.bookingId || !body?.type) return jsonError("MISSING_FIELDS");
  const type = String(body.type) as CommType;
  if (!COMM_TYPES.includes(type)) return jsonError("INVALID_TYPE");

  const booking = await prisma.homestayBooking.findFirst({
    where: { id: String(body.bookingId), ownerId: user.id },
    include: { property: { select: { propertyName: true } }, payments: true },
  });
  if (!booking) return jsonError("NOT_FOUND", 404);

  const lang: Lang = body.language === "en" ? "en" : body.language === "bm" ? "bm" : (booking.preferredLanguage as Lang);
  const verified = fromCents(booking.payments.filter((p) => p.paymentStatus === "VERIFIED").reduce((s, p) => s + toCents(p.paymentAmount), 0));

  const mb: MessageBooking = {
    bookingReference: booking.bookingReference,
    guestName: booking.guestName,
    guestPhone: booking.guestPhone,
    guestEmail: booking.guestEmail,
    preferredLanguage: lang,
    propertyName: booking.property.propertyName,
    checkInDate: booking.checkInDate,
    checkOutDate: booking.checkOutDate,
    totalAmount: booking.totalAmount,
    requiredDeposit: booking.requiredDeposit,
    verifiedAmount: verified,
    paymentDeadline: booking.paymentDeadline,
    bookingStatus: booking.bookingStatus,
    paymentStatus: booking.paymentStatus,
    numberOfGuests: booking.totalGuests,
    numberOfNights: booking.numberOfNights,
  };

  const message = buildMessage(type, mb, lang, {
    remarks: body.remarks ? String(body.remarks) : undefined,
    checkInInstructions: booking.checkInInstructions || undefined,
    refundAmount: body.refundAmount ? Number(body.refundAmount) : undefined,
    refundStatus: body.refundStatus ? String(body.refundStatus) : undefined,
  });
  const subject = commSubject(type, booking.bookingReference, lang);

  return NextResponse.json({
    ok: true,
    message,
    subject,
    language: lang,
    guestPhone: booking.guestPhone,
    guestEmail: booking.guestEmail,
  });
}

// Log a prepared/sent communication (channel opened by the owner)
export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.bookingId || !body?.type || !body?.channel) return jsonError("MISSING_FIELDS");
  const booking = await prisma.homestayBooking.findFirst({
    where: { id: String(body.bookingId), ownerId: user.id },
    select: { id: true, guestPhone: true, guestEmail: true },
  });
  if (!booking) return jsonError("NOT_FOUND", 404);

  const recipient = String(body.channel) === "WHATSAPP" ? booking.guestPhone : booking.guestEmail;
  const comm = await prisma.bookingCommunication.create({
    data: {
      bookingId: booking.id,
      ownerId: user.id,
      communicationType: String(body.type),
      communicationChannel: String(body.channel), // WHATSAPP | EMAIL | COPY
      recipient: recipient || "-",
      messageLanguage: body.language === "en" ? "en" : "bm",
      communicationStatus: String(body.status || (String(body.channel) === "WHATSAPP" ? "WHATSAPP_OPENED" : String(body.channel) === "EMAIL" ? "EMAIL_DRAFT_OPENED" : "PREPARED")),
    },
  });
  return NextResponse.json({ ok: true, id: comm.id });
}
