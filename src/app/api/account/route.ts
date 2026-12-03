import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { verifyPassword } from "@/lib/utils";
import { deleteFile } from "@/lib/storage";
import { notify } from "@/lib/notifications";

// Password + typed confirmation required. Soft-deletes the account:
// personal data anonymised, sessions revoked, login permanently disabled,
// historical financial/tenancy records preserved.
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  const password = String(body?.password || "");
  const confirmWord = String(body?.confirmWord || "").toUpperCase();
  if (!password || !["PADAM", "DELETE"].includes(confirmWord)) return jsonError("CONFIRMATION_REQUIRED", 400);

  const profile = await prisma.profile.findUnique({ where: { id: user.id } });
  if (!profile) return jsonError("UNAUTHORIZED", 401);
  if (!verifyPassword(password, profile.passwordHash)) return jsonError("INVALID_PASSWORD", 401);

  if (user.role === "OWNER") {
    // obligations check
    const [activeBookings, activeTenancies, published, pendingPayments] = await Promise.all([
      prisma.homestayBooking.count({ where: { ownerId: user.id, bookingStatus: { in: ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN"] } } }),
      prisma.tenancy.count({ where: { ownerId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } } }),
      prisma.property.count({ where: { ownerId: user.id, status: "PUBLISHED" } }),
      prisma.rentalPayment.count({ where: { ownerId: user.id, status: "SUBMITTED" } }),
    ]);
    if (activeBookings > 0 || activeTenancies > 0 || published > 0 || pendingPayments > 0) {
      return NextResponse.json(
        { error: "HAS_OBLIGATIONS", details: { activeBookings, activeTenancies, published, pendingPayments } },
        { status: 409 }
      );
    }
    // unpublish + archive remaining properties, revoke unused invitations
    await prisma.property.updateMany({ where: { ownerId: user.id, status: { not: "ARCHIVED" } }, data: { status: "ARCHIVED" } });
    await prisma.tenantInvitation.updateMany({ where: { ownerId: user.id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    // remove profile photo
    const bp = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });
    if (bp?.profilePhotoPath) {
      await deleteFile("businessProfile", bp.profilePhotoPath).catch(() => {});
      await prisma.businessProfile.delete({ where: { ownerId: user.id } }).catch(() => {});
    }
  } else {
    // tenant obligations
    const [activeTenancy, pendingPayments] = await Promise.all([
      prisma.tenancy.findFirst({ where: { profileId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } } }),
      prisma.rentalPayment.count({ where: { tenancy: { profileId: user.id }, status: "SUBMITTED" } }),
    ]);
    if (activeTenancy || pendingPayments > 0) {
      return NextResponse.json(
        { error: "HAS_OBLIGATIONS", details: { activeTenancy: Boolean(activeTenancy), pendingPayments } },
        { status: 409 }
      );
    }
    // notify owner of former tenant account closure
    const tenancies = await prisma.tenancy.findMany({ where: { profileId: user.id }, select: { ownerId: true } });
    for (const t of tenancies) {
      await notify({
        recipientProfileId: t.ownerId,
        notificationType: "TENANT_ACCOUNT_DELETED",
        title: "Akaun Penyewa Dipadam / Tenant Account Deleted",
        message: `${user.fullName} (${user.email}) telah memadam akaun mereka. Rekod sewaan dikekalkan. / The tenant deleted their account. Tenancy records are retained.`,
      });
    }
    // detach tenancy records from the profile (history preserved, anonymised)
    await prisma.tenancy.updateMany({ where: { profileId: user.id }, data: { profileId: null, status: "ENDED" } });
  }

  // anonymise + disable, revoke sessions
  await prisma.$transaction([
    prisma.profile.update({
      where: { id: user.id },
      data: {
        fullName: user.role === "OWNER" ? profile.fullName : "Deleted User",
        email: `deleted-${user.id}@deleted.dteratabak.invalid`,
        phone: null,
        passwordHash: "account-deleted:" + crypto.randomUUID(),
      },
    }),
    prisma.session.deleteMany({ where: { profileId: user.id } }),
    prisma.notification.deleteMany({ where: { recipientProfileId: user.id } }),
  ]);

  await prisma.auditLog.create({
    data: { actorId: user.id, actionType: "ACCOUNT_DELETED", entityType: "profile", entityId: user.id, metadata: JSON.stringify({ role: user.role }) },
  });

  return NextResponse.json({ ok: true });
}
