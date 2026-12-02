import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import { t, fmtMYR, fmtDate } from "@/lib/i18n";
import { parseFacilities } from "@/lib/utils";
import StatusBadge from "@/components/StatusBadge";
import Gallery from "@/components/Gallery";

export const dynamic = "force-dynamic";

export default async function TenantPropertyPage() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!tenancy) {
    return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;
  }

  const p = tenancy.property;
  const facilities = parseFacilities(p.facilities);
  const houseRules = lang === "en" ? p.houseRulesEn || p.houseRulesBm : p.houseRulesBm || p.houseRulesEn;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Gallery images={p.images} propertyName={p.propertyName} />

      <div className="card p-6">
        <h2 className="text-xl font-bold text-[#123D32]">{p.propertyName}</h2>
        <p className="mt-1 text-gray-500">{p.address}, {p.postcode ? `${p.postcode} ` : ""}{p.city}, {p.state}</p>

        <div className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
          <div><p className="text-gray-500">{t("monthly_rent", lang)}</p><p className="font-bold">{fmtMYR(tenancy.monthlyRent)}</p></div>
          <div><p className="text-gray-500">{t("rental_due_day", lang)}</p><p className="font-bold">{tenancy.paymentDueDay}</p></div>
          <div><p className="text-gray-500">{t("tenancy_start", lang)}</p><p className="font-bold">{fmtDate(tenancy.tenancyStart, lang)}</p></div>
          <div><p className="text-gray-500">{t("tenancy_end", lang)}</p><p className="font-bold">{tenancy.tenancyEnd ? fmtDate(tenancy.tenancyEnd, lang) : "—"}</p></div>
        </div>
        {tenancy.roomOrUnit && <p className="mt-2 text-sm">{L("Bilik / unit", "Room / unit")}: <b>{tenancy.roomOrUnit}</b></p>}

        {facilities.length > 0 && (
          <div className="mt-4">
            <h3 className="font-bold text-[#123D32]">{t("facilities", lang)}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {facilities.map((f) => <span key={f} className="badge bg-gray-100 text-gray-700">{f}</span>)}
            </div>
          </div>
        )}

        {houseRules && (
          <div className="mt-4">
            <h3 className="font-bold text-[#123D32]">{t("house_rules", lang)}</h3>
            <p className="mt-1 whitespace-pre-line text-sm text-gray-700">{houseRules}</p>
          </div>
        )}

        {tenancy.utilityInfo && (
          <div className="mt-4 rounded-lg bg-[#E8F4EC] p-3 text-sm">
            <b>{L("Maklumat utiliti", "Utility information")}:</b> {tenancy.utilityInfo}
          </div>
        )}

        <div className="mt-4 border-t border-gray-100 pt-4 text-sm text-gray-600">
          <b>{t("owner_contact", lang)}:</b> {p.owner.fullName}
          {p.contact?.phoneNumber ? ` · ${p.contact.phoneNumber}` : ""}
        </div>
      </div>
    </div>
  );
}
