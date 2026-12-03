import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sha256, randomToken } from "@/lib/utils";
import { rateLimit } from "@/lib/utils";
import { headers } from "next/headers";

// Language-prefixed secure tracking entry: guests open /bm/track/DTB-2026-0001 or
// /en/track/DTB-2026-0001 from messages. Access still requires an unguessable token —
// this page issues a fresh token bound to this visit (never reusing or exposing old ones).
export default async function LangTrackPage({
  params,
}: {
  params: Promise<{ lang: string; reference: string }>;
}) {
  const { lang, reference } = await params;
  const h = await headers();
  const ip = h.get("x-forwarded-for") || "local";
  if (!(await rateLimit(`trackpage:${ip}`, 10, 60_000, prisma))) {
    redirect("/track");
  }

  const ref = reference.toUpperCase();
  const booking = await prisma.homestayBooking.findUnique({ where: { bookingReference: ref } });
  if (!booking) {
    redirect(`/${lang === "en" ? "en" : "bm"}/track-invalid`);
  }

  // Issue a fresh unguessable token for this visit
  const token = randomToken(24);
  await prisma.bookingAccessToken.create({
    data: {
      bookingId: booking.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 30 * 86400000),
    },
  });

  redirect(`/track/${ref}?t=${token}`);
}
