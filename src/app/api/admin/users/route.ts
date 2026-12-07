import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { hashPassword, toCents } from "@/lib/utils";

// User Account Management — accessible ONLY to system administrators (Profile.isAdmin).
// Never returns password hashes, tokens or secrets.
async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER" || !user.isAdmin) return null;
  const profile = await prisma.profile.findUnique({ where: { id: user.id } });
  if (!profile?.isAdmin || !profile?.isActive) return null;
  return { user, profile };
}

// GET: full account list + summary (search/filter/pagination done client-side for this scale)
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return jsonError("UNAUTHORIZED", 401);

  const profiles = await prisma.profile.findMany({
    select: {
      id: true, fullName: true, email: true, phone: true, role: true, isAdmin: true,
      isActive: true, mustChangePassword: true, lastLoginAt: true, createdAt: true,
      tenancies: { select: { property: { select: { propertyName: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  const accounts = profiles.map((p) => ({
    id: p.id,
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    role: p.role,
    isAdmin: p.isAdmin,
    isActive: p.isActive,
    mustChangePassword: p.mustChangePassword,
    lastLoginAt: p.lastLoginAt?.toISOString() || null,
    createdAt: p.createdAt.toISOString(),
    passwordStatus: "SET (bcrypt)", // hashing method only — never the hash itself
    assignedProperties: Array.isArray(p.tenancies) ? p.tenancies.map((t: any) => t.property?.propertyName || "") : [],
  }));

  const now = Date.now();
  const summary = {
    total: accounts.length,
    owners: accounts.filter((a) => a.role === "OWNER").length,
    tenants: accounts.filter((a) => a.role === "TENANT").length,
    active: accounts.filter((a) => a.isActive).length,
    inactive: accounts.filter((a) => !a.isActive).length,
    recent: accounts.filter((a) => now - new Date(a.createdAt).getTime() < 30 * 86400000).length,
    admins: accounts.filter((a) => a.isAdmin).length,
  };

  return NextResponse.json({ accounts, summary });
}

// POST { action, userId, ... } — admin account actions
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.action || !body?.userId) return jsonError("MISSING_FIELDS");

  const target = await prisma.profile.findUnique({ where: { id: String(body.userId) } });
  if (!target) return jsonError("NOT_FOUND", 404);

  // Safety: admins cannot deactivate/delete themselves, other admins, or accounts with active obligations
  if (target.id === admin.user.id && ["DEACTIVATE", "DELETE", "RESET_PASSWORD"].includes(String(body.action))) {
    return NextResponse.json({ error: "SELF_ACTION_FORBIDDEN", message: "Anda tidak boleh lakukan tindakan ini pada akaun sendiri. / You cannot perform this action on your own account." }, { status: 409 });
  }

  switch (String(body.action)) {
    case "ACTIVATE":
      await prisma.profile.update({ where: { id: target.id }, data: { isActive: true } });
      break;

    case "DEACTIVATE": {
      const activeTenancy = await prisma.tenancy.count({ where: { OR: [{ ownerId: target.id, status: { in: ["ACTIVE", "UPCOMING"] } }, { profileId: target.id, status: { in: ["ACTIVE", "UPCOMING"] } }] } });
      const activeBookings = await prisma.homestayBooking.count({ where: { ownerId: target.id, bookingStatus: { in: ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN"] } } });
      const published = await prisma.property.count({ where: { ownerId: target.id, status: "PUBLISHED" } });
      if (activeTenancy > 0 || activeBookings > 0 || published > 0) {
        return NextResponse.json(
          { error: "HAS_OBLIGATIONS", message: `Akaun mempunyai urusan aktif (sewaan: ${activeTenancy}, tempahan: ${activeBookings}, hartanah diterbitkan: ${published}). / Account has active obligations.`, details: { activeTenancy, activeBookings, published } },
          { status: 409 }
        );
      }
      await prisma.profile.update({ where: { id: target.id }, data: { isActive: false } });
      await prisma.session.deleteMany({ where: { profileId: target.id } });
      break;
    }

    case "EDIT": {
      const data: Record<string, unknown> = {};
      if (body.fullName) data.fullName = String(body.fullName).trim();
      if (body.phone !== undefined) data.phone = String(body.phone).trim() || null;
      if (body.email) {
        const email = String(body.email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("INVALID_EMAIL");
        const dupe = await prisma.profile.findUnique({ where: { email } });
        if (dupe && dupe.id !== target.id) return NextResponse.json({ error: "EMAIL_TAKEN" }, { status: 409 });
        data.email = email;
      }
      await prisma.profile.update({ where: { id: target.id }, data });
      break;
    }

    case "RESET_PASSWORD": {
      // generate a temporary password; force change on next login; invalidate all sessions
      const temp = "DTB-" + Math.random().toString(36).slice(2, 10);
      await prisma.profile.update({
        where: { id: target.id },
        data: { passwordHash: hashPassword(temp), mustChangePassword: true, isActive: true },
      });
      await prisma.session.deleteMany({ where: { profileId: target.id } });
      await prisma.auditLog.create({
        data: { actorId: admin.user.id, actionType: "ADMIN_PASSWORD_RESET", entityType: "profile", entityId: target.id },
      });
      // return the temp password ONCE over this authenticated admin response only
      return NextResponse.json({ ok: true, temporaryPassword: temp, warning: "Kata laluan sementara — papar sekali sahaja. Pengguna mesti menukar selepas log masuk. / Temporary password — shown once; user must change it after login." });
    }

    case "DELETE": {
      if (target.isAdmin) return NextResponse.json({ error: "ADMIN_PROTECTED" }, { status: 409 });
      // reuse the existing account-deletion rules inline (obligations first)
      if (target.role === "OWNER") {
        const [activeBookings, activeTenancies, published, pendingPayments] = await Promise.all([
          prisma.homestayBooking.count({ where: { ownerId: target.id, bookingStatus: { in: ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN"] } } }),
          prisma.tenancy.count({ where: { ownerId: target.id, status: { in: ["ACTIVE", "UPCOMING"] } } }),
          prisma.property.count({ where: { ownerId: target.id, status: "PUBLISHED" } }),
          prisma.rentalPayment.count({ where: { ownerId: target.id, status: "SUBMITTED" } }),
        ]);
        if (activeBookings > 0 || activeTenancies > 0 || published > 0 || pendingPayments > 0) {
          return NextResponse.json({ error: "HAS_OBLIGATIONS", message: "Akaun masih mempunyai urusan aktif. / Account has active obligations.", details: { activeBookings, activeTenancies, published, pendingPayments } }, { status: 409 });
        }
        await prisma.property.updateMany({ where: { ownerId: target.id, status: { not: "ARCHIVED" } }, data: { status: "ARCHIVED" } });
        await prisma.tenantInvitation.updateMany({ where: { ownerId: target.id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      } else {
        const activeTenancy = await prisma.tenancy.count({ where: { profileId: target.id, status: { in: ["ACTIVE", "UPCOMING"] } } });
        if (activeTenancy > 0) return NextResponse.json({ error: "HAS_OBLIGATIONS", message: "Penyewa masih mempunyai sewaan aktif. / Tenant has an active tenancy.", details: { activeTenancy } }, { status: 409 });
        await prisma.tenancy.updateMany({ where: { profileId: target.id }, data: { profileId: null, status: "ENDED" } });
      }
      await prisma.profile.update({
        where: { id: target.id },
        data: {
          fullName: target.role === "OWNER" ? target.fullName : "Deleted User",
          email: `deleted-${target.id}@deleted.dteratabak.invalid`,
          phone: null,
          passwordHash: "account-deleted:" + Math.random().toString(36).slice(2),
          isActive: false,
        },
      });
      await prisma.session.deleteMany({ where: { profileId: target.id } });
      await prisma.notification.deleteMany({ where: { recipientProfileId: target.id } });
      break;
    }

    default:
      return jsonError("INVALID_ACTION");
  }

  await prisma.auditLog.create({
    data: { actorId: admin.user.id, actionType: `ADMIN_${String(body.action).toUpperCase()}`, entityType: "profile", entityId: target.id, metadata: JSON.stringify({ email: target.email, role: target.role }) },
  });
  return NextResponse.json({ ok: true });
}
