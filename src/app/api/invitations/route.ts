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

// DELETE an invitation PIN record.
//  - Unused / expired / revoked invitations: permanently removed (they can never be reused).
//  - USED invitations: removed from the visible management table, but historical records
//    (tenant account, tenancy, agreements, payments) are preserved — the row is hard-deleted
//    only after confirming no data loss, since Tenancy.invitationId is a plain reference.
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");
  const invitation = await prisma.tenantInvitation.findFirst({
    where: { id, ownerId: user.id },
    include: { tenancies: { select: { id: true } } },
  });
  if (!invitation) return jsonError("NOT_FOUND", 404);

  if (invitation.usedAt && invitation.tenancies.length > 0) {
    // Used with a registered tenancy: preserve history — only detach + log, then delete the PIN record.
    await prisma.$transaction(async (tx) => {
      await tx.invitationCommunication.deleteMany({ where: { invitationId: id } });
      await tx.tenancy.updateMany({ where: { invitationId: id }, data: { invitationId: null } });
      await tx.tenantInvitation.delete({ where: { id } });
      await tx.auditLog.create({
        data: { actorId: user.id, actionType: "INVITATION_PIN_DELETED_USED", entityType: "tenantInvitation", entityId: id, metadata: JSON.stringify({ tenant: invitation.intendedTenantName, preservedTenancies: invitation.tenancies.length }) },
      });
    });
    return NextResponse.json({ ok: true, deleted: true, usedPreserved: true });
  }

  // Unused / expired / revoked: permanent delete + revoke semantics guaranteed by removal
  await prisma.$transaction(async (tx) => {
    await tx.invitationCommunication.deleteMany({ where: { invitationId: id } });
    await tx.tenantInvitation.delete({ where: { id } });
    await tx.auditLog.create({
      data: { actorId: user.id, actionType: "INVITATION_PIN_DELETED", entityType: "tenantInvitation", entityId: id, metadata: JSON.stringify({ tenant: invitation.intendedTenantName }) },
    });
  });
  return NextResponse.json({ ok: true, deleted: true });
}
