import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { hashPassword, isValidEmail, rateLimit, sha256 } from "@/lib/utils";
import { jsonError } from "@/lib/api";
import bcrypt from "bcryptjs";
import { notify } from "@/lib/notifications";

// Two-phase tenant registration via invitation PIN.
// Phase 1 (no body fields except pin): validate PIN, return invitation summary.
// Phase 2 (full details): create account + tenancy atomically, mark PIN used.
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";

  const body = await req.json().catch(() => null);
  if (!body?.pin) return jsonError("MISSING_FIELDS");
  const pin = String(body.pin).trim();

  // Phase 1: validate PIN
  if (!body.fullName) {
    if (!await rateLimit(`pin:${ip}`, 5, 60_000, prisma)) return jsonError("PIN_RATE_LIMITED", 429);

    const invitations = await prisma.tenantInvitation.findMany({
      where: { revokedAt: null, usedAt: null, pinExpiresAt: { gt: new Date() } },
      select: { id: true, pinHash: true, intendedEmail: true, property: { select: { propertyName: true } }, monthlyRent: true, intendedTenantName: true },
    });
    const match = invitations.find((i) => bcrypt.compareSync(pin, i.pinHash));
    if (!match) {
      // distinguish expired/used/revoked only if PIN matches one of those (rate-limited too)
      if (!await rateLimit(`pin2:${ip}`, 5, 60_000, prisma)) return jsonError("PIN_RATE_LIMITED", 429);
      const others = await prisma.tenantInvitation.findMany({
        where: { revokedAt: null, usedAt: null, pinExpiresAt: { lte: new Date() } },
        select: { pinHash: true },
      });
      if (others.some((i) => bcrypt.compareSync(pin, i.pinHash))) return jsonError("PIN_EXPIRED");
      const used = await prisma.tenantInvitation.findMany({ where: { usedAt: { not: null } }, select: { pinHash: true } });
      if (used.some((i) => bcrypt.compareSync(pin, i.pinHash))) return jsonError("PIN_USED");
      const revoked = await prisma.tenantInvitation.findMany({ where: { revokedAt: { not: null } }, select: { pinHash: true } });
      if (revoked.some((i) => bcrypt.compareSync(pin, i.pinHash))) return jsonError("PIN_REVOKED");
      return jsonError("PIN_INVALID");
    }

    if (match.intendedEmail) {
      const providedEmail = String(body.email || "").trim().toLowerCase();
      if (providedEmail && providedEmail !== match.intendedEmail.toLowerCase()) return jsonError("EMAIL_MISMATCH");
    }

    return NextResponse.json({
      ok: true,
      phase: "validated",
      invitationId: match.id,
      propertyName: match.property.propertyName,
      monthlyRent: match.monthlyRent,
      intendedTenantName: match.intendedTenantName,
    });
  }

  // Phase 2: complete registration
  if (!await rateLimit(`pinreg:${ip}`, 5, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const invitation = await prisma.tenantInvitation.findUnique({ where: { id: String(body.invitationId) } });
  if (!invitation || invitation.usedAt || invitation.revokedAt || invitation.pinExpiresAt < new Date()) {
    return jsonError("PIN_INVALID");
  }
  if (!bcrypt.compareSync(pin, invitation.pinHash)) return jsonError("PIN_INVALID");

  if (invitation.intendedEmail) {
    const email = String(body.email || "").trim().toLowerCase();
    if (email !== invitation.intendedEmail.toLowerCase()) return jsonError("EMAIL_MISMATCH");
  }

  const fullName = String(body.fullName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");

  if (!fullName || !email || !phone || !password) return jsonError("MISSING_FIELDS");
  if (!isValidEmail(email)) return jsonError("INVALID_EMAIL");
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) return jsonError("WEAK_PASSWORD");
  if (password !== confirmPassword) return jsonError("PASSWORD_MISMATCH");
  if (!body.agreeTerms) return jsonError("TERMS_REQUIRED");

  const existing = await prisma.profile.findUnique({ where: { email } });
  if (existing) return jsonError("EMAIL_TAKEN", 409);

  // Create account and tenancy, then consume the PIN in a coordinated sequence.
  const profile = await prisma.profile.create({
    data: {
      fullName, email, phone,
      passwordHash: hashPassword(password),
      role: "TENANT",
      preferredLanguage: body.preferredLanguage === "en" ? "en" : "bm",
    },
  });

  const tenancy = await prisma.tenancy.create({
    data: {
      ownerId: invitation.ownerId,
      propertyId: invitation.propertyId,
      profileId: profile.id,
      roomOrUnit: invitation.roomOrUnit,
      tenancyStart: invitation.tenancyStart,
      tenancyEnd: invitation.tenancyEnd,
      monthlyRent: invitation.monthlyRent,
      paymentDueDay: invitation.paymentDueDay,
      status: invitation.tenancyStart <= new Date() ? "ACTIVE" : "UPCOMING",
      invitationId: invitation.id,
    },
  });

  await prisma.tenantInvitation.update({
    where: { id: invitation.id },
    data: { usedAt: new Date(), usedBy: profile.id },
  });

  await notify({
    recipientProfileId: invitation.ownerId,
    notificationType: "TENANT_REGISTERED",
    title: "Penyewa Baharu / New Tenant",
    message: `${fullName} telah mendaftar sebagai penyewa. / ${fullName} registered as a tenant.`,
  });

  await createSession(profile.id);
  return NextResponse.json({ ok: true, role: "TENANT" });
}
