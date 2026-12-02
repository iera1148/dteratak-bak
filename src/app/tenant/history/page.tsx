import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import { t, fmtMYR, fmtDate } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import ResubmitReceiptButton from "@/components/ResubmitReceiptButton";
import { History } from "lucide-react";

export const dynamic = "force-dynamic";

const CATEGORY_LABELS: Record<string, [string, string]> = {
  RENT: ["Sewa bulanan", "Monthly rent"],
  ELECTRICITY: ["Elektrik", "Electricity"],
  WATER: ["Air", "Water"],
  INTERNET: ["Internet", "Internet"],
  MAINTENANCE: ["Penyelenggaraan", "Maintenance"],
  DEPOSIT: ["Deposit sewa", "Rental deposit"],
  OTHER: ["Lain-lain", "Other"],
};

export default async function TenantPaymentHistoryPage({ searchParams }: { searchParams: Promise<{ status?: string; category?: string }> }) {
  const sp = await searchParams;
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!tenancy) return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;

  const payments = tenancy.rentalPayments
    .filter((p) => (!sp.status || p.status === sp.status))
    .filter((p) => (!sp.category || p.rentalCharge?.category === sp.category));

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("payment_history", lang)}</h2>

      <div className="flex flex-wrap gap-2">
        {["ALL", "SUBMITTED", "VERIFIED", "REJECTED"].map((f) => (
          <a key={f} href={`/tenant/history?status=${f}${sp.category ? `&category=${sp.category}` : ""}`}
            className={`rounded-full px-3 py-1 text-sm ${(sp.status || "ALL") === f ? "bg-[#145C43] text-white" : "bg-white text-gray-600"}`}>
            {f === "ALL" ? t("all", lang) : <StatusBadge status={f} lang={lang} />}
          </a>
        ))}
      </div>

      <div className="card overflow-x-auto p-5">
        <table className="w-full min-w-[700px]">
          <thead><tr className="border-b border-gray-100">
            <th className="table-th">{L("Kategori", "Category")}</th>
            <th className="table-th">{t("billing_period", lang)}</th>
            <th className="table-th">{t("amount", lang)}</th>
            <th className="table-th">{t("payment_date", lang)}</th>
            <th className="table-th">{L("Resit", "Receipt")}</th>
            <th className="table-th">{t("status", lang)}</th>
            <th className="table-th">{t("notes", lang)}</th>
          </tr></thead>
          <tbody>
            {payments.map((p) => {
              const cat = p.rentalCharge ? CATEGORY_LABELS[p.rentalCharge.category] : null;
              return (
                <tr key={p.id} className="border-b border-gray-50">
                  <td className="table-td">{cat ? (lang === "en" ? cat[1] : cat[0]) : "-"}</td>
                  <td className="table-td">{p.rentalCharge?.billingPeriod || "-"}</td>
                  <td className="table-td font-semibold">{fmtMYR(p.amount)}</td>
                  <td className="table-td text-xs">{fmtDate(p.paymentDate, lang)}</td>
                  <td className="table-td">
                    {p.receiptStoragePath && (
                      <a href={`/api/files/rental-receipts?path=${encodeURIComponent(p.receiptStoragePath)}`} target="_blank" className="text-xs font-semibold text-[#145C43] hover:underline">
                        {L("Lihat", "View")}
                      </a>
                    )}
                  </td>
                  <td className="table-td">
                    <StatusBadge status={p.status} lang={lang} />
                    {p.status === "REJECTED" && <div className="mt-1"><ResubmitReceiptButton lang={lang} paymentId={p.id} /></div>}
                  </td>
                  <td className="table-td text-xs text-gray-500">{p.ownerRemarks || p.remarks || "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {payments.length === 0 && <p className="py-8 text-center text-sm text-gray-400"><History className="mx-auto mb-2" size={24} /> {L("Tiada bayaran.", "No payments.")}</p>}
      </div>
    </div>
  );
}
