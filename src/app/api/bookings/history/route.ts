import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { toCents } from "@/lib/utils";
import { deleteFile } from "@/lib/storage";

// Booking History management: archive / restore / delete (individual + bulk).
// Eligibility for permanent deletion:
//   - status in REJECTED / EXPIRED / CANCELLED / COMPLETED
//   - no verified payments, no pending payment submissions, no pending refunds
// Completed bookings WITH verified payments may be ARCHIVED but not permanently deleted.
const ACTIVE_STATUSES = ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN", "CHECKED_OUT"];

function eligibility(b: { bookingStatus: string; payments: { paymentStatus: string; receiptStoragePath?: string | null }[]; refunds: { refundStatus: string }[] }) {
  const blocked: string[] = [];
  if (ACTIVE_STATUSES.includes(b.bookingStatus)) blocked.push("tempahan aktif / active booking");
  if (b.payments.some((p) => p.paymentStatus === "VERIFIED")) blocked.push("rekod pembayaran disahkan / verified payment");
  if (b.payments.some((p) => p.paymentStatus === "SUBMITTED" || p.paymentStatus === "UNDER_REVIEW")) blocked.push("bayaran menunggu pengesahan / pending verification");
  if (b.refunds.some((r) => r.refundStatus === "PENDING" || r.refundStatus === "PROCESSING")) blocked.push("bayaran balik belum selesai / pending refund");
  return { eligible: blocked.length === 0, blocked };
}

// POST { action: "ARCHIVE"|"RESTORE"|"DELETE", bookingIds: [...] }
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.action || !Array.isArray(body.bookingIds) || body.bookingIds.length === 0) return jsonError("MISSING_FIELDS");
  const action = String(body.action);
  const ids = body.bookingIds.map(String);

  const bookings = await prisma.homestayBooking.findMany({
    where: { id: { in: ids }, ownerId: user.id },
    include: { payments: { select: { paymentStatus: true, receiptStoragePath: true } }, refunds: { select: { refundStatus: true } } },
  });

  const results = { archived: 0, restored: 0, deleted: 0, restricted: [] as { id: string; reasons: string[] }[] };
  const storageCleanup: { bucket: "homestayReceipts"; path: string }[] = [];

  for (const b of bookings) {
    const { eligible, blocked } = eligibility(b);

    if (action === "ARCHIVE") {
      if (ACTIVE_STATUSES.includes(b.bookingStatus)) {
        results.restricted.push({ id: b.id, reasons: ["tempahan aktif / active booking"] });
        continue;
      }
      await prisma.homestayBooking.update({ where: { id: b.id }, data: { archivedAt: new Date() } });
      results.archived++;
      continue;
    }

    if (action === "RESTORE") {
      await prisma.homestayBooking.update({ where: { id: b.id }, data: { archivedAt: null } });
      results.restored++;
      continue;
    }

    if (action === "DELETE") {
      if (!eligible) {
        results.restricted.push({ id: b.id, reasons: blocked });
        continue;
      }
      // recheck within transaction to avoid races with concurrent verification/approval
      await prisma.$transaction(async (tx) => {
        const fresh = await tx.homestayBooking.findUnique({ where: { id: b.id }, include: { payments: { select: { paymentStatus: true, receiptStoragePath: true } }, refunds: { select: { refundStatus: true } } } });
        if (!fresh || eligibility(fresh).eligible === false) throw new Error("RACE_RESTRICTED");
        // revoke tracking tokens so deleted links can't upload receipts
        await tx.bookingAccessToken.deleteMany({ where: { bookingId: b.id } });
        // remove obsolete availability reservations
        await tx.availability.deleteMany({ where: { bookingId: b.id } });
        // delete eligible dependents (communications, notifications, history, refunds — all eligible for non-financial records)
        await tx.bookingCommunication.deleteMany({ where: { bookingId: b.id } });
        await tx.notification.deleteMany({ where: { bookingId: b.id } });
        await tx.bookingStatusHistory.deleteMany({ where: { bookingId: b.id } });
        await tx.bookingRefund.deleteMany({ where: { bookingId: b.id } });
        await tx.bookingCancellationRequest.deleteMany({ where: { bookingId: b.id } });
        // eligible bookings have no verified payments; remove submitted/rejected payment records + collect receipt paths
        for (const p of fresh.payments) {
          if (p.receiptStoragePath) storageCleanup.push({ bucket: "homestayReceipts", path: p.receiptStoragePath });
        }
        await tx.homestayPayment.deleteMany({ where: { bookingId: b.id } });
        await tx.homestayBooking.delete({ where: { id: b.id } });
      });
      results.deleted++;
    }
  }

  // storage cleanup AFTER DB commits (best-effort; failures leave harmless orphan objects)
  for (const f of storageCleanup) {
    try { await deleteFile(f.bucket, f.path); } catch { /* retry-safe */ }
  }

  await prisma.auditLog.create({
    data: { actorId: user.id, actionType: `BOOKING_HISTORY_${action}`, entityType: "homestayBooking", entityId: ids.join(",").slice(0, 200), metadata: JSON.stringify({ archived: results.archived, restored: results.restored, deleted: results.deleted, restricted: results.restricted.length }) },
  });

  return NextResponse.json({ ok: true, ...results });
}
