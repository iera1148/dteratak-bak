import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { fmtDate } from "@/lib/i18n";
import AgreementWizard from "@/components/AgreementWizard";
import AgreementActions from "@/components/AgreementActions";
import { FileText, Plus, Upload } from "lucide-react";
import AgreementUploadForm from "@/components/AgreementUploadForm";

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

export default async function OwnerAgreementsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const tenancies = await prisma.tenancy.findMany({
    where: { ownerId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: { tenant: { select: { fullName: true, phone: true, email: true } }, property: { select: { propertyName: true } } },
  });
  const agreements = await prisma.tenancyAgreement.findMany({
    where: { ownerId: user.id },
    include: { tenancy: { include: { tenant: { select: { fullName: true, phone: true, email: true } }, property: { select: { propertyName: true } } } }, versions: { orderBy: { versionNumber: "desc" } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold text-[#123D32]">{L("Penjana Surat Perjanjian Sewa", "Tenancy Agreement Generator")}</h2>

      <AgreementWizard
        lang={lang}
        tenancies={tenancies.map((tc) => ({
          id: tc.id,
          label: `${tc.property.propertyName} — ${tc.tenant?.fullName || "-"}`,
          propertyName: tc.property.propertyName,
          tenantName: tc.tenant?.fullName || "",
          tenantPhone: tc.tenant?.phone || "",
          tenantEmail: tc.tenant?.email || "",
          monthlyRent: tc.monthlyRent,
          paymentDueDay: tc.paymentDueDay,
          tenancyStart: tc.tenancyStart.toISOString(),
          tenancyEnd: tc.tenancyEnd?.toISOString() || "",
          roomOrUnit: tc.roomOrUnit || "",
          ownerName: user.fullName,
          ownerPhone: user.phone || "",
          ownerEmail: user.email,
        }))}
      />

      {/* history */}
      <div className="card p-5">
        <h3 className="font-bold text-[#123D32]">{L("Sejarah Perjanjian", "Agreement History")}</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead><tr className="border-b border-gray-100">
              <th className="table-th">{L("Rujukan", "Reference")}</th>
              <th className="table-th">{L("Penyewa", "Tenant")}</th>
              <th className="table-th">{L("Hartanah", "Property")}</th>
              <th className="table-th">{L("Tempoh", "Period")}</th>
              <th className="table-th">{L("Sewa", "Rent")}</th>
              <th className="table-th">{L("Status", "Status")}</th>
              <th className="table-th">{L("Tindakan", "Actions")}</th>
            </tr></thead>
            <tbody>
              {agreements.map((a) => {
                const st = STATUS_LABELS[a.agreementStatus] || [a.agreementStatus, a.agreementStatus];
                return (
                  <tr key={a.id} className="border-b border-gray-50">
                    <td className="table-td font-mono text-xs">{a.agreementReference} <span className="text-gray-400">v{a.agreementVersion}</span></td>
                    <td className="table-td">{a.tenancy.tenant?.fullName || "-"}</td>
                    <td className="table-td">{a.tenancy.property.propertyName}</td>
                    <td className="table-td text-xs">{a.tenancyStartDate ? fmtDate(a.tenancyStartDate, lang) : "—"} → {a.tenancyEndDate ? fmtDate(a.tenancyEndDate, lang) : "—"}</td>
                    <td className="table-td">{a.monthlyRent ? `RM ${a.monthlyRent.toFixed(2)}` : "—"}</td>
                    <td className="table-td"><span className="badge bg-gray-100 text-gray-700">{st[lang === "en" ? 1 : 0]}</span></td>
                    <td className="table-td">
                      <AgreementActions lang={lang} agreement={{
                        id: a.id,
                        reference: a.agreementReference,
                        status: a.agreementStatus,
                        hasGenerated: Boolean(a.generatedPdfPath),
                        hasSigned: Boolean(a.signedDocumentPath),
                        acknowledged: Boolean(a.acknowledgedAt),
                        versions: a.versions.map((v) => ({ versionNumber: v.versionNumber, createdAt: v.createdAt.toISOString(), path: v.documentStoragePath })),
                      }}
                      tenantName={a.tenancy.tenant?.fullName || ""}
                      tenantPhone={a.tenancy.tenant?.phone || ""}
                      tenantEmail={a.tenancy.tenant?.email || ""}
                      propertyName={a.tenancy.property.propertyName}
                      tenancyStart={a.tenancyStartDate ? fmtDate(a.tenancyStartDate, lang) : ""}
                      tenancyEnd={a.tenancyEndDate ? fmtDate(a.tenancyEndDate, lang) : ""} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {agreements.length === 0 && (
            <p className="py-6 text-center text-sm text-gray-400"><FileText className="mx-auto mb-2" size={24} /> {L("Tiada perjanjian. Cipta draf pertama di atas.", "No agreements yet. Create your first draft above.")}</p>
          )}
        </div>
      </div>

      {/* legacy upload */}
      <div className="card p-5">
        <h3 className="flex items-center gap-2 font-bold text-[#123D32]"><Upload size={16} /> {L("Muat Naik Perjanjian Sedia Ada", "Upload Existing Agreement")}</h3>
        <p className="mt-1 text-xs text-gray-500">{L("Muat naik perjanjian PDF anda sendiri jika anda tidak mahu menggunakan penjana.", "Upload your own agreement PDF if you prefer not to use the generator.")}</p>
        <div className="mt-3">
          <AgreementUploadForm
            lang={lang}
            tenancies={tenancies.map((tc) => ({ id: tc.id, label: `${tc.property.propertyName} — ${tc.tenant?.fullName || "-"}` }))}
          />
        </div>
      </div>
    </div>
  );
}
