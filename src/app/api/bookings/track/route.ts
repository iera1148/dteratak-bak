import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/api";
import { rateLimit, sha256, randomToken } from "@/lib/utils";

// Look up booking by reference and issue a secure tracking link (rate-limited, unguessable token).
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!await rateLimit(`track:${ip}`, 10, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const body = await req.json().catch(() => null);
  const ref = String(body?.reference || "").trim().toUpperCase();
  if (!ref) return jsonError("MISSING_FIELDS");

  const booking = await prisma.homestayBooking.findUnique({ where: { bookingReference: ref } });
  if (!booking) return jsonError("NOT_FOUND", 404);

  // Issue (or re-issue) a fresh unguessable token
  const token = randomToken(24);
  await prisma.bookingAccessToken.create({
    data: { bookingId: booking.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 365 * 86400000) },
  });

  return NextResponse.json({ ok: true, trackingPath: `/track/${booking.bookingReference}?t=${token}` });
}
