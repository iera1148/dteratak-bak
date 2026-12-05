import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError, getLang } from "@/lib/api";
import { nightsBetween, rateLimit, isValidEmail, isValidMYSPhone, toCents, addMoney } from "@/lib/utils";
import { createBookingToken } from "@/lib/booking-token";
import { notify } from "@/lib/notifications";

// Public booking submission — no account required.
export async function POST(req: NextRequest) {
  try {
    return await handlePost(req);
  } catch (e: any) {
    console.error("[booking] submission failed:", e?.code || e?.message);
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}

async function handlePost(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!await rateLimit(`booking:${ip}`, 5, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const body = await req.json().catch(() => null);
  if (!body?.propertyId) return jsonError("MISSING_FIELDS");

  const property = await prisma.property.findUnique({
    where: { id: String(body.propertyId) },
    include: { paymentSetting: true, availability: true, images: { orderBy: { displayOrder: "asc" }, take: 1 } },
  });
  if (!property || property.propertyType !== "HOMESTAY" || property.status !== "PUBLISHED") {
    return jsonError("NOT_FOUND", 404);
  }

  const guestName = String(body.guestName || "").trim();
  const guestEmail = String(body.guestEmail || "").trim().toLowerCase();
  const guestPhone = String(body.guestPhone || "").trim();
  const checkIn = new Date(String(body.checkInDate || ""));
  const checkOut = new Date(String(body.checkOutDate || ""));
  const adults = Math.max(1, parseInt(body.numberOfAdults) || 1);
  const children = Math.max(0, parseInt(body.numberOfChildren) || 0);
  const totalGuests = adults + children;
  const preferredLanguage = body.preferredLanguage === "en" ? "en" : "bm";

  if (!guestName || !guestEmail || !guestPhone) return jsonError("MISSING_FIELDS");
  if (!isValidEmail(guestEmail)) return jsonError("INVALID_EMAIL");
  if (!isValidMYSPhone(guestPhone)) return jsonError("INVALID_PHONE");
  if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime()) || checkOut <= checkIn || checkIn < new Date(new Date().setHours(0, 0, 0, 0))) {
    return jsonError("INVALID_DATES");
  }
  if (!body.agreeTerms) return jsonError("TERMS_REQUIRED");

  const nights = nightsBetween(checkIn, checkOut);
  if (nights < property.minStayNights) return jsonError("MIN_STAY", 400);

  if (totalGuests > property.guestCapacity) return jsonError("CAPACITY_EXCEEDED", 400);

  // Availability check (checkout day does not block same-day check-in)
  const overlapping = property.availability.filter(
    (a) => a.startDate < checkOut && a.endDate > checkIn && a.status !== "EXPIRED"
  );
  if (overlapping.some((a) => a.status === "CONFIRMED" || a.status === "RESERVED" || a.status === "BLOCKED")) {
    return jsonError("NOT_AVAILABLE", 409);
  }
  if (overlapping.some((a) => a.status === "PENDING")) {
    // pending requests do not guarantee reservation but we reject new requests on the same dates to keep the queue clean
    return jsonError("PENDING_EXISTS", 409);
  }

  // Server-side price calculation
  const nightlyRate = property.pricePerNight || 0;
  const cleaningFee = property.cleaningFee || 0;
  const accommodation = addMoney(...Array(nights).fill(nightlyRate));
  const total = addMoney(accommodation, cleaningFee);

  let requiredDeposit = 0;
  const ps = property.paymentSetting;
  const depositType = property.depositType;
  if (depositType === "FULL") requiredDeposit = total;
  else if (depositType === "PERCENT") requiredDeposit = Math.round((total * Math.min(100, Math.max(0, property.depositValue))) / 100 * 100) / 100;
  else if (depositType === "FIXED") requiredDeposit = Math.min(total, property.depositValue);
  // NONE => 0

  // Booking reference: derive from max existing sequence (count-based generation collides
  // after deletions) and retry on the rare concurrent-insert race.
  const year = new Date().getFullYear();
  let bookingReference = "";
  let booking: any = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    // fetch existing refs for the year and compute max sequence (count-based generation collides after deletions)
    const refs = await prisma.homestayBooking.findMany({
      where: { bookingReference: { startsWith: `DTB-${year}-` } },
      select: { bookingReference: true },
    });
    const maxSeq = refs.reduce((m, r) => Math.max(m, parseInt(r.bookingReference.split("-")[2], 10) || 0), 0);
    bookingReference = `DTB-${year}-${String(maxSeq + 1).padStart(4, "0")}`;
    try {
      booking = await prisma.homestayBooking.create({
        data: {
          bookingReference,
      ownerId: property.ownerId,
      propertyId: property.id,
      guestName,
      guestEmail,
      guestPhone,
      preferredLanguage,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      numberOfAdults: adults,
      numberOfChildren: children,
      totalGuests,
      numberOfNights: nights,
      nightlyRateSnapshot: nightlyRate,
      cleaningFeeSnapshot: cleaningFee,
      additionalCharges: 0,
      totalAmount: total,
      requiredDeposit,
      bookingStatus: "PENDING",
      paymentStatus: "UNPAID",
      cancellationPolicySnapshot: ps?.cancellationPolicy || "",
      paymentPolicySnapshot: JSON.stringify({
        depositType: property.depositType,
        depositValue: property.depositValue,
        balancePolicy: property.balancePolicy,
        cashAllowed: property.cashAllowed,
      }),
        },
      });
      break;
    } catch (e: any) {
      if (e?.code === "P2002" && attempt < 4) continue; // concurrent reference race — retry
      throw e;
    }
  }

  await prisma.bookingStatusHistory.create({
    data: { bookingId: booking.id, previousStatus: "PENDING", newStatus: "PENDING", remarks: "Booking request submitted" },
  });

  const token = await createBookingToken(booking.id);

  await notify({
    recipientProfileId: property.ownerId,
    bookingId: booking.id,
    notificationType: "NEW_BOOKING",
    title: "Tempahan Baharu / New Booking",
    message: `${property.propertyName}: ${guestName}, ${bookingReference}`,
  });

  return NextResponse.json({
    ok: true,
    bookingReference: booking.bookingReference,
    token,
    trackingPath: `/track/${booking.bookingReference}?t=${token}`,
    total, requiredDeposit, nights, accommodation, cleaningFee,
  });
}
