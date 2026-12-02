import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import { t, fmtMYR, fmtDate } from "@/lib/i18n";
import { toCents, fromCents } from "@/lib/utils";
import StatusBadge from "@/components/StatusBadge";
import Link from "next/link";
import { Home, Banknote, CalendarClock, AlertTriangle, Wallet, Phone, Mail, MessageCircle } from "lucide-react";
import { waLink } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TenantOverview() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!tenancy) {
    return (
      <div className="card p-10 text-center">
        <Home className="mx-auto mb-3 text-[#87A98C]" size={36} />
        <p className="font-bold text-[#123D32]">{L("Tiada sewaan aktif", "No active tenancy")}</p>
        <p className="mt-1 text-sm text-gray-500">
          {L("Sewaan anda akan dipaparkan setelah pemilik menetapkannya. Sila hubungi pemilik anda.", "Your tenancy will appear once your owner assigns it. Please contact your owner.")}
        </p>
      </div>
    );
  }

  const paid = fromCents(tenancy.rentalPayments.filter((p) => p.status === "VERIFIED").reduce((s, p) => s + toCents(p.amount), 0));
  const due = fromCents(tenancy.rentalCharges.reduce((s, c) => s + toCents(c.amountDue), 0));
  const outstanding = Math.max(0, due - paid);
  const nextCharge = tenancy.rentalCharges
    .filter((c) => c.status !== "PAID")
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
  const latestPayment = tenancy.rentalPayments[0];
  const activeReports = tenancy.maintenanceReports?.length ?? 0;
  const cover = tenancy.property.images.find((i) => i.isCover) || tenancy.property.images[0];
  const contact = tenancy.property.contact;

  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        {cover && (
          <img src={`/api/files/property-images?path=${encodeURIComponent(cover.storagePath)}`} alt="" className="h-48 w-full object-cover" />
        )}
        <div className="p-5">
          <h2 className="text-xl font-bold text-[#123D32]">{tenancy.property.propertyName}</h2>
          <p className="text-sm text-gray-500">{tenancy.property.address}, {tenancy.property.city}, {tenancy.property.state}</p>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-lg bg-gray-50 p-3 text-center">
              <p className="text-xs text-gray-500">{t("monthly_rent", lang)}</p>
              <p className="font-bold text-[#123D32]">{fmtMYR(tenancy.monthlyRent)}</p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-center">
              <p className="text-xs text-gray-500"><CalendarClock size={12} className="mr-1 inline" />{t("next_due", lang)}</p>
              <p className="font-bold text-blue-700">{nextCharge ? fmtDate(nextCharge.dueDate, lang) : "—"}</p>
            </div>
            <div className="rounded-lg bg-red-50 p-3 text-center">
              <p className="text-xs text-gray-500"><Wallet size={12} className="mr-1 inline" />{t("outstanding_balance", lang)}</p>
              <p className="font-bold text-red-600">{fmtMYR(outstanding)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 text-center">
              <p className="text-xs text-gray-500">{t("latest_payment_status", lang)}</p>
              <p className="mt-1">{latestPayment ? <StatusBadge status={latestPayment.status} lang={lang} /> : "—"}</p>
            </div>
          </div>
          {outstanding > 0 && (
            <Link href="/tenant/payment" className="btn-gold mt-4">
              <Banknote size={16} /> {L("Buat Bayaran", "Make Payment")}
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="font-bold text-[#123D32]">{L("Sejarah Bayaran Terkini", "Recent Payments")}</h3>
          <div className="mt-3 space-y-2">
            {tenancy.rentalPayments.slice(0, 5).map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 text-sm">
                <div>
                  <p className="font-medium">{fmtMYR(p.amount)}</p>
                  <p className="text-xs text-gray-500">{fmtDate(p.paymentDate, lang)} · {p.paymentMethod === "DUITNOW" ? "DuitNow QR" : p.paymentMethod === "BANK_TRANSFER" ? L("Pindahan Bank", "Bank Transfer") : p.paymentMethod === "CASH" ? L("Tunai", "Cash") : p.paymentMethod}</p>
                </div>
                <StatusBadge status={p.status === "SUBMITTED" ? "SUBMITTED" : p.status} lang={lang} />
              </div>
            ))}
            {tenancy.rentalPayments.length === 0 && <p className="text-sm text-gray-400">{L("Tiada bayaran lagi.", "No payments yet.")}</p>}
            <Link href="/tenant/history" className="block text-sm font-semibold text-[#145C43] hover:underline">{L("Lihat semua", "View all")} →</Link>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="font-bold text-[#123D32]">{t("owner_contact", lang)}</h3>
          <p className="mt-2 text-sm text-gray-600">{tenancy.property.owner.fullName}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {contact?.whatsappNumber && (
              <a href={waLink(contact.whatsappNumber, `Salam sejahtera! Saya penyewa ${tenancy.property.propertyName}.`)} target="_blank" rel="noreferrer" className="btn-primary !py-2 text-sm">
                <MessageCircle size={14} /> WhatsApp
              </a>
            )}
            {(contact?.phoneNumber || tenancy.property.owner.phone) && (
              <a href={`tel:${contact?.phoneNumber || tenancy.property.owner.phone}`} className="btn-outline !py-2 text-sm"><Phone size={14} /> {L("Telefon", "Call")}</a>
            )}
            <Link href="/tenant/contact" className="btn-outline !py-2 text-sm">{L("Lanjut", "More")}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
