import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { fmtMYR, fmtDate, t } from "@/lib/i18n";
import { toCents, fromCents } from "@/lib/utils";
import Link from "next/link";
import {
  Home, Users, CalendarCheck, Banknote, TrendingUp, TrendingDown, Wallet, Clock,
} from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import { ContactCard } from "@/components/ContactCard";
import { prisma as prismaClient } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function OwnerOverview() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const businessProfile = await prismaClient.businessProfile.findUnique({ where: { ownerId: user.id } });

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  // Aggregations instead of loading full tables (fewer rows over the wire).
  const [
    properties, bookings, activeTenants, homestayIncomeAgg, rentalIncomeAgg,
    expenseAgg, monthlyHomestayAgg, monthlyRentalAgg, monthlyExpenseAgg,
    outstandingAgg, awaitingHs, awaitingRent, notifications,
  ] = await Promise.all([
    prisma.property.findMany({ where: { ownerId: user.id }, select: { propertyType: true, status: true } }),
    prisma.homestayBooking.findMany({
      where: { ownerId: user.id },
      select: { id: true, bookingStatus: true, checkInDate: true, guestName: true, bookingReference: true, createdAt: true, property: { select: { propertyName: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tenancy.count({ where: { ownerId: user.id, status: "ACTIVE" } }),
    prisma.homestayPayment.aggregate({ where: { booking: { ownerId: user.id }, paymentStatus: "VERIFIED" }, _sum: { paymentAmount: true } }),
    prisma.rentalPayment.aggregate({ where: { ownerId: user.id, status: "VERIFIED" }, _sum: { amount: true } }),
    prisma.expense.aggregate({ where: { ownerId: user.id }, _sum: { amount: true } }),
    prisma.homestayPayment.aggregate({ where: { booking: { ownerId: user.id }, paymentStatus: "VERIFIED", verifiedAt: { gte: monthStart } }, _sum: { paymentAmount: true } }),
    prisma.rentalPayment.aggregate({ where: { ownerId: user.id, status: "VERIFIED", verifiedAt: { gte: monthStart } }, _sum: { amount: true } }),
    prisma.expense.aggregate({ where: { ownerId: user.id, expenseDate: { gte: monthStart } }, _sum: { amount: true } }),
    prisma.rentalCharge.findMany({
      where: { ownerId: user.id, status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] } },
      select: { amountDue: true },
    }),
    prisma.homestayPayment.count({ where: { booking: { ownerId: user.id }, paymentStatus: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.rentalPayment.count({ where: { ownerId: user.id, status: "SUBMITTED" } }),
    prisma.notification.findMany({ where: { recipientProfileId: user.id }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, title: true, message: true, isRead: true, createdAt: true } }),
  ]);

  // Outstanding rental: charges minus verified payments, computed in DB via groupBy where possible
  const unpaidCharges = outstandingAgg.reduce((s2, c) => s2 + c.amountDue, 0);
  const paidForOpen = await prisma.rentalPayment.aggregate({
    where: { ownerId: user.id, status: "VERIFIED", rentalChargeId: { not: null }, rentalCharge: { status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] } } },
    _sum: { amount: true },
  });
  const outstandingRental = Math.max(0, unpaidCharges - (paidForOpen._sum.amount || 0));

  const verifiedHomestay = homestayIncomeAgg._sum.paymentAmount || 0;
  const verifiedRental = rentalIncomeAgg._sum.amount || 0;
  const totalExpenses = expenseAgg._sum.amount || 0;
  const netFlow = verifiedHomestay + verifiedRental - totalExpenses;
  const monthlyHomestay = monthlyHomestayAgg._sum.paymentAmount || 0;
  const monthlyRental = monthlyRentalAgg._sum.amount || 0;
  const monthlyExpenses = monthlyExpenseAgg._sum.amount || 0;
  const monthlyIncome = monthlyHomestay + monthlyRental;

  const homestays = properties.filter((p) => p.propertyType === "HOMESTAY");
  const rentals = properties.filter((p) => p.propertyType === "RENTAL");
  const pendingBookings = bookings.filter((b) => b.bookingStatus === "PENDING").length;
  const confirmedBookings = bookings.filter((b) => b.bookingStatus === "CONFIRMED").length;
  const upcomingCheckins = bookings.filter((b) => b.bookingStatus === "CONFIRMED" && b.checkInDate >= now).length;
  const awaitingVerification = awaitingHs + awaitingRent;

  const stats = [
    { icon: Home, label: L("Properti", "Properties"), value: properties.filter((p) => p.status !== "ARCHIVED").length, sub: `${homestays.length} ${L("homestay", "homestays")} · ${rentals.length} ${L("sewaan", "rentals")}` },
    { icon: Users, label: L("Penyewa aktif", "Active tenants"), value: activeTenants },
    { icon: CalendarCheck, label: L("Tempahan menunggu", "Pending bookings"), value: pendingBookings, sub: `${confirmedBookings} ${L("disahkan", "confirmed")}` },
    { icon: Clock, label: L("Daftar masuk akan datang", "Upcoming check-ins"), value: upcomingCheckins },
    { icon: Banknote, label: L("Baki sewa tertunggak", "Outstanding rental"), value: fmtMYR(outstandingRental) },
    { icon: Clock, label: L("Menunggu pengesahan", "Awaiting verification"), value: awaitingVerification },
    { icon: TrendingUp, label: L("Pendapatan bulan ini", "Monthly income"), value: fmtMYR(monthlyIncome), sub: `${fmtMYR(monthlyHomestay)} HS · ${fmtMYR(monthlyRental)} ${L("sewa", "rent")}` },
    { icon: TrendingDown, label: L("Perbelanjaan bulan ini", "Monthly expenses"), value: fmtMYR(monthlyExpenses) },
    { icon: Wallet, label: L("Aliran tunai bersih", "Net cash flow"), value: fmtMYR(netFlow), accent: netFlow >= 0 ? "text-emerald-600" : "text-red-600" },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
              <s.icon size={15} /> {s.label}
            </div>
            <p className={`mt-2 text-xl font-bold text-[#123D32] ${s.accent || ""}`}>{s.value}</p>
            {s.sub && <p className="mt-1 text-xs text-gray-400">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent bookings */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-[#123D32]">{L("Tempahan Terkini", "Recent Bookings")}</h2>
            <Link href="/owner/bookings" className="text-sm font-semibold text-[#145C43] hover:underline">{L("Lihat semua", "View all")}</Link>
          </div>
          {bookings.slice(0, 5).map((b) => (
            <div key={b.id} className="flex items-center justify-between border-b border-gray-50 py-2 last:border-0">
              <div>
                <p className="text-sm font-medium">{b.guestName} <span className="font-mono text-xs text-gray-400">{b.bookingReference}</span></p>
                <p className="text-xs text-gray-500">{b.property.propertyName} · {fmtDate(b.checkInDate, lang)}</p>
              </div>
              <StatusBadge status={b.bookingStatus} lang={lang} />
            </div>
          ))}
          {bookings.length === 0 && <p className="text-sm text-gray-400">{L("Tiada tempahan.", "No bookings.")}</p>}
        </div>

        {/* Notifications */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-[#123D32]">{L("Aktiviti Terkini", "Recent Activity")}</h2>
            <Link href="/owner/notifications" className="text-sm font-semibold text-[#145C43] hover:underline">{L("Lihat semua", "View all")}</Link>
          </div>
          {notifications.map((n) => (
            <div key={n.id} className={`rounded-lg p-2.5 text-sm ${n.isRead ? "" : "bg-[#E8F4EC]"}`}>
              <p className="font-medium text-[#123D32]">{n.title}</p>
              <p className="text-xs text-gray-500">{n.message} · {fmtDate(n.createdAt, lang)}</p>
            </div>
          ))}
          {notifications.length === 0 && <p className="text-sm text-gray-400">{t("no_notifications", lang)}</p>}
        </div>
      </div>

      <ContactCard lang={lang} profile={businessProfile} />

      <div className="card p-5">
        <h2 className="mb-3 font-bold text-[#123D32]">{L("Tindakan Pantas", "Quick Actions")}</h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/owner/properties" className="btn-outline">+ {L("Tambah Properti", "Add Property")}</Link>
          <Link href="/owner/invitations" className="btn-outline">+ {L("Jemput Penyewa", "Invite Tenant")}</Link>
          <Link href="/owner/expenses" className="btn-outline">+ {L("Tambah Perbelanjaan", "Add Expense")}</Link>
          <Link href="/owner/financial" className="btn-outline">{L("Laporan Kewangan", "Financial Reports")}</Link>
        </div>
      </div>
    </div>
  );
}
