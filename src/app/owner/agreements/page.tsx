import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtDate } from "@/lib/i18n";
import AgreementUploadForm from "@/components/AgreementUploadForm";
import StatusBadge from "@/components/StatusBadge";
import { FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OwnerAgreementsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const tenancies = await prisma.tenancy.findMany({
    where: { ownerId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { tenant: { select: { fullName: true } }, property: { select: { propertyName: true } } },
  });
  const agreements = await prisma.tenancyAgreement.findMany({
    where: { ownerId: user.id },
    include: { tenancy: { include: { tenant: { select: { fullName: true } }, property: { select: { propertyName: true } } } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_agreements", lang)}</h2>

      <AgreementUploadForm
        lang={lang}
        tenancies={tenancies.map((tc) => ({ id: tc.id, label: `${tc.property.propertyName} — ${tc.tenant?.fullName || "-"}` }))}
      />

      <div className="card p-5">
        <h3 className="font-bold text-[#123D32]">{L("Sejarah Perjanjian", "Agreement History")}</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[650px]">
            <thead><tr className="border-b border-gray-100">
              <th className="table-th">{L("Tajuk", "Title")}</th>
              <th className="table-th">{L("Penyewa", "Tenant")}</th>
              <th className="table-th">{L("Tempoh", "Period")}</th>
              <th className="table-th">{t("status", lang)}</th>
              <th className="table-th">{t("actions", lang)}</th>
            </tr></thead>
            <tbody>
              {agreements.map((a) => (
                <tr key={a.id} className="border-b border-gray-50">
                  <td className="table-td font-medium">{a.documentTitle}</td>
                  <td className="table-td">{a.tenancy.tenant?.fullName || "-"}<br /><span className="text-xs text-gray-400">{a.tenancy.property.propertyName}</span></td>
                  <td className="table-td text-xs">{fmtDate(a.startDate, lang)} → {a.endDate ? fmtDate(a.endDate, lang) : "—"}</td>
                  <td className="table-td"><StatusBadge status={a.status === "ACTIVE" ? "ACTIVE" : "ARCHIVED"} lang={lang} /></td>
                  <td className="table-td">
                    <a href={`/api/files/tenancy-agreements?path=${encodeURIComponent(a.documentStoragePath)}`} target="_blank" className="btn-outline !py-1 !px-2 text-xs">{t("download", lang)}</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {agreements.length === 0 && <p className="py-6 text-center text-sm text-gray-400"><FileText className="mx-auto mb-2" size={24} /> {L("Tiada perjanjian dimuat naik.", "No agreements uploaded.")}</p>}
        </div>
      </div>
    </div>
  );
}
