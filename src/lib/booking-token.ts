import { prisma } from "./db";
import { sha256, randomToken } from "./utils";

export async function createBookingToken(bookingId: string): Promise<string> {
  const token = randomToken(24);
  await prisma.bookingAccessToken.create({
    data: { bookingId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 365 * 86400000) },
  });
  return token;
}

export async function resolveBookingToken(token: string) {
  const rec = await prisma.bookingAccessToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { booking: { include: { property: { include: { images: true, contact: true } } } } },
  });
  if (!rec || rec.revokedAt) return null;
  if (rec.expiresAt && rec.expiresAt < new Date()) return null;
  return rec.booking;
}
