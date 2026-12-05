import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { fmtMYR, fmtDate } from "@/lib/i18n";
import BookingHistoryTable from "@/components/BookingHistoryTable";

export const dynamic = "force-dynamic";

export default async function BookingHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string; status?: string; q?: string; pay?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const sp = await searchParams;
  const archived = sp.archived === "1";

  const bookings = await prisma.homestayBooking.findMany({
    where: {
      ownerId: user.id,
      archivedAt: archived ? { not: null } : null,
      ...(sp.status ? { bookingStatus: sp.status } : {}),
      ...(sp.pay ? { paymentStatus: sp.pay } : {}),
      ...(sp.q ? { OR: [{ bookingReference: { contains: sp.q } }, { guestName: { contains: sp.q } }] } : {}),
    },
    select: {
      id: true, bookingReference: true, guestName: true, bookingStatus: true, paymentStatus: true,
      totalAmount: true, checkInDate: true, checkOutDate: true, createdAt: true, archivedAt: true,
      property: { select: { propertyName: true } },
      payments: { select: { paymentStatus: true } },
      refunds: { select: { refundStatus: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{L("Sejarah Tempahan", "Booking History")}</h2>
      <BookingHistoryTable
        lang={lang}
        archived={archived}
        bookings={bookings.map((b) => ({
          id: b.id, bookingReference: b.bookingReference, guestName: b.guestName,
          propertyName: b.property.propertyName, bookingStatus: b.bookingStatus,
          paymentStatus: b.paymentStatus, totalAmount: b.totalAmount,
          checkInDate: b.checkInDate.toISOString(), checkOutDate: b.checkOutDate.toISOString(),
          createdAt: b.createdAt.toISOString(),
          hasVerified: b.payments.some((p) => p.paymentStatus === "VERIFIED"),
          hasPendingRefund: b.refunds.some((r) => r.refundStatus === "PENDING" || r.refundStatus === "PROCESSING"),
        }))}
      />
    </div>
  );
}
