import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { generatePin, rateLimit } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { addDays } from "@/lib/utils";

function startOfDayUTC(d: Date, dayOfMonth?: number): Date {
  const x = new Date(d);
  if (dayOfMonth) x.setUTCDate(dayOfMonth);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

// Create tenant invitation and return plaintext PIN (shown once)
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.propertyId || !body?.intendedTenantName || !body?.monthlyRent) return jsonError("MISSING_FIELDS");

  const property = await prisma.property.findFirst({
    where: { id: String(body.propertyId), ownerId: user.id, propertyType: "RENTAL" },
  });
  if (!property) return jsonError("NOT_FOUND", 404);

  const monthlyRent = Number(body.monthlyRent);
  const paymentDueDay = Math.min(28, Math.max(1, parseInt(body.paymentDueDay) || 1));
  const tenancyStart = new Date(String(body.tenancyStart || ""));
  const tenancyEnd = body.tenancyEnd ? new Date(String(body.tenancyEnd)) : null;
  const expiryDays = Math.min(90, Math.max(1, parseInt(body.expiryDays) || 7));

  if (!monthlyRent || monthlyRent <= 0 || isNaN(tenancyStart.getTime())) return jsonError("MISSING_FIELDS");
  if (tenancyEnd && tenancyEnd <= tenancyStart) return jsonError("INVALID_DATES");

  const pin = generatePin();
  const invitation = await prisma.tenantInvitation.create({
    data: {
      ownerId: user.id,
      propertyId: property.id,
      intendedTenantName: String(body.intendedTenantName).trim(),
      intendedEmail: body.intendedEmail ? String(body.intendedEmail).trim().toLowerCase() : null,
      intendedPhone: body.intendedPhone ? String(body.intendedPhone).trim() : null,
      monthlyRent,
      paymentDueDay,
      tenancyStart,
      tenancyEnd,
      roomOrUnit: body.roomOrUnit ? String(body.roomOrUnit).trim() : null,
      remarks: body.remarks ? String(body.remarks) : null,
      pinHash: bcrypt.hashSync(pin, 10),
      pinExpiresAt: addDays(new Date(), expiryDays),
    },
  });

  return NextResponse.json({ ok: true, invitationId: invitation.id, pin, expiresAt: invitation.pinExpiresAt });
}

// Revoke an unused invitation
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");
  const invitation = await prisma.tenantInvitation.findFirst({ where: { id, ownerId: user.id } });
  if (!invitation) return jsonError("NOT_FOUND", 404);
  if (invitation.usedAt) return jsonError("ALREADY_USED", 409);
  await prisma.tenantInvitation.update({ where: { id }, data: { revokedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
