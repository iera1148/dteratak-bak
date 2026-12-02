import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import { t, fmtDate } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import { FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function TenantAgreementPage() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!tenancy) return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;

  const agreement = tenancy.agreements[0];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{t("tenancy_agreement", lang)}</h2>
      {!agreement ? (
        <div className="card p-10 text-center text-gray-500"><FileText className="mx-auto mb-3" size={36} /> {t("no_agreement", lang)}</div>
      ) : (
        <div className="card p-6">
          <h3 className="font-bold text-[#123D32]">{agreement.documentTitle}</h3>
          <div className="mt-3 text-sm text-gray-600">
            <p><b>{t("tenancy_start", lang)}:</b> {fmtDate(agreement.startDate, lang)}</p>
            <p><b>{t("tenancy_end", lang)}:</b> {agreement.endDate ? fmtDate(agreement.endDate, lang) : "—"}</p>
          </div>
          <a href={`/api/files/tenancy-agreements?path=${encodeURIComponent(agreement.documentStoragePath)}`} target="_blank" className="btn-primary mt-5">
            {t("download", lang)} (PDF)
          </a>
          <p className="mt-3 text-xs text-gray-400">
            {L("Dokumen dimuat naik oleh pemilik. Ia bukan tandatangan digital yang mengikat secara sah.", "Document uploaded by the owner. It is not a legally binding digital signature.")}
          </p>
        </div>
      )}
    </div>
  );
}
