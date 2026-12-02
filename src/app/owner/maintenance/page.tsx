import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtDate } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import MaintenanceActions from "@/components/MaintenanceActions";
import { Wrench } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OwnerMaintenancePage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const reports = await prisma.maintenanceReport.findMany({
    where: { ownerId: user.id },
    include: { tenancy: { include: { tenant: { select: { fullName: true } }, property: { select: { propertyName: true } } } }, updates: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_maintenance", lang)}</h2>

      {reports.length === 0 ? (
        <div className="card p-10 text-center text-gray-500"><Wrench className="mx-auto mb-3" size={36} /> {L("Tiada laporan penyelenggaraan.", "No maintenance reports.")}</div>
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <div key={r.id} className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-[#123D32]">{r.title}</h3>
                  <p className="text-sm text-gray-500">{r.tenancy.property.propertyName} · {r.tenancy.tenant?.fullName || "-"} · {fmtDate(r.createdAt, lang)}</p>
                </div>
                <StatusBadge status={r.status} lang={lang} />
              </div>
              <p className="mt-2 text-sm text-gray-700">{r.description}</p>
              {r.ownerRemarks && <p className="mt-2 rounded bg-gray-50 p-2 text-sm text-gray-600">{r.ownerRemarks}</p>}
              {r.updates.length > 0 && (
                <div className="mt-2 space-y-1">
                  {r.updates.map((u) => (
                    <p key={u.id} className="text-xs text-gray-400">{fmtDate(u.createdAt, lang)} — {u.status}{u.remarks ? `: ${u.remarks}` : ""}</p>
                  ))}
                </div>
              )}
              <div className="mt-3 border-t border-gray-100 pt-3">
                <MaintenanceActions lang={lang} report={{ id: r.id, status: r.status, title: r.title, imageStoragePath: r.imageStoragePath }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
