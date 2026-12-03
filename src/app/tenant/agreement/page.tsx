import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { t, fmtDate, fmtMYR } from "@/lib/i18n";
import TenantAckButton from "@/components/TenantAckButton";
import { FileText, Download } from "lucide-react";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, [string, string]> = {
  DRAFT: ["Draf", "Draft"],
  GENERATED: ["Dijana", "Generated"],
  AWAITING_SIGNATURE: ["Menunggu Tandatangan", "Awaiting Signature"],
  SIGNED_ACTIVE: ["Bertandatangan / Aktif", "Signed / Active"],
  EXPIRED: ["Luput", "Expired"],
  TERMINATED: ["Ditetapkan", "Terminated"],
  ARCHIVED: ["Arkib", "Archived"],
};

export default async function TenantAgreementPage() {
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const { getSessionUser } = await import("@/lib/auth");
  const me = await getSessionUser();
  if (!me) return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;
  const myTenancy = await prisma.tenancy.findFirst({
    where: { profileId: me.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { agreements: { orderBy: { createdAt: "desc" } }, property: { select: { propertyName: true } } },
  });
  if (!myTenancy) return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;

  const agreement = myTenancy.agreements.find((a) => ["AWAITING_SIGNATURE", "SIGNED_ACTIVE"].includes(a.agreementStatus)) || myTenancy.agreements[0];

  if (!agreement) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h2 className="text-xl font-bold text-[#123D32]">{t("tenancy_agreement", lang)}</h2>
        <div className="card p-10 text-center text-gray-500"><FileText className="mx-auto mb-3" size={36} /> {t("no_agreement", lang)}</div>
      </div>
    );
  }

  const st = STATUS_LABELS[agreement.agreementStatus] || [agreement.agreementStatus, agreement.agreementStatus];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{t("tenancy_agreement", lang)}</h2>
      <div className="card p-6">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-[#123D32]">{agreement.documentTitle || st[lang === "en" ? 1 : 0]}</h3>
            <p className="font-mono text-sm text-gray-500">{agreement.agreementReference} · v{agreement.agreementVersion}</p>
          </div>
          <span className="badge bg-gray-100 text-gray-700">{st[lang === "en" ? 1 : 0]}</span>
        </div>
        <div className="mt-3 text-sm text-gray-600">
          <p><b>{L("Hartanah", "Property")}:</b> {myTenancy.property.propertyName}</p>
          <p><b>{t("monthly_rent", lang)}:</b> {agreement.monthlyRent ? fmtMYR(agreement.monthlyRent) : "—"}</p>
          <p><b>{t("tenancy_start", lang)}:</b> {agreement.tenancyStartDate ? fmtDate(agreement.tenancyStartDate, lang) : "—"}</p>
          <p><b>{t("tenancy_end", lang)}:</b> {agreement.tenancyEndDate ? fmtDate(agreement.tenancyEndDate, lang) : "—"}</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {agreement.generatedPdfPath && (
            <a href={`/api/agreements/${agreement.id}?kind=generated`} target="_blank" className="btn-primary">
              <Download size={15} /> {L("Muat Turun Perjanjian", "Download Agreement")}
            </a>
          )}
          {agreement.signedDocumentPath && (
            <a href={`/api/agreements/${agreement.id}?kind=signed`} target="_blank" className="btn-outline">
              <Download size={15} /> {L("Salinan Bertandatangan", "Signed Copy")}
            </a>
          )}
          {!agreement.acknowledgedAt && (
            <TenantAckButton lang={lang} agreementId={agreement.id} />
          )}
        </div>
        {agreement.acknowledgedAt && (
          <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {L("Resit penerimaan diakui pada", "Receipt acknowledged on")} {fmtDate(agreement.acknowledgedAt, lang)} — {L("ini bukan tandatangan digital atau penerimaan sah terma.", "this is not a digital signature or legally binding acceptance.")}
          </p>
        )}
        <p className="mt-3 text-xs text-gray-400">
          {L("Dokumen rasmi dimiliki oleh pemilik. Penyewa tidak boleh mengubah terma perjanjian.", "Official documents belong to the owner. Tenants cannot modify agreement terms.")}
        </p>
      </div>
    </div>
  );
}
