import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import { t, fmtDate } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import MaintenanceReportForm from "@/components/MaintenanceReportForm";

export const dynamic = "force-dynamic";

export default async function TenantMaintenancePage() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!tenancy) return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;

  const reports = tenancy.maintenanceReports || [];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("td_maintenance", lang)}</h2>
      <MaintenanceReportForm lang={lang} />

      <div className="space-y-4">
        {reports.map((r) => (
          <div key={r.id} className="card p-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-[#123D32]">{r.title}</h3>
                <p className="text-sm text-gray-500">{fmtDate(r.createdAt, lang)}</p>
              </div>
              <StatusBadge status={r.status} lang={lang} />
            </div>
            <p className="mt-2 text-sm text-gray-700">{r.description}</p>
            {r.imageStoragePath && (
              <img src={`/api/files/maintenance?path=${encodeURIComponent(r.imageStoragePath)}`} alt="" className="mt-3 h-32 rounded-lg object-cover" />
            )}
            {r.ownerRemarks && (
              <p className="mt-3 rounded-lg bg-[#E8F4EC] p-3 text-sm"><b>{L("Catatan pemilik", "Owner remarks")}:</b> {r.ownerRemarks}</p>
            )}
          </div>
        ))}
        {reports.length === 0 && <p className="card p-10 text-center text-sm text-gray-400">{L("Tiada laporan dihantar.", "No reports submitted.")}</p>}
      </div>
    </div>
  );
}
