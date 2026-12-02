import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import { t } from "@/lib/i18n";
import { waLink } from "@/lib/utils";
import { MessageCircle, Phone, Mail } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function TenantContactPage() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!tenancy) return <div className="card p-10 text-center text-gray-500">{L("Tiada sewaan aktif.", "No active tenancy.")}</div>;

  const contact = tenancy.property.contact;
  const wa = contact?.whatsappNumber || contact?.phoneNumber;
  const phone = contact?.phoneNumber || tenancy.property.owner.phone;
  const email = contact?.businessEmail || tenancy.property.owner.email;
  const msg = `Salam sejahtera! Saya ${""}penyewa ${tenancy.property.propertyName}. Saya ingin berbincang mengenai sewaan saya.`;
  const msgEn = `Hello! I am the tenant of ${tenancy.property.propertyName}. I would like to discuss my tenancy.`;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{t("td_contact", lang)}</h2>
      <div className="card p-6">
        <p className="text-lg font-bold text-[#123D32]">{tenancy.property.owner.fullName}</p>
        <p className="text-sm text-gray-500">{tenancy.property.propertyName}</p>
        <div className="mt-5 flex flex-col gap-3">
          {wa && (
            <a href={waLink(wa, lang === "en" ? msgEn : msg)} target="_blank" rel="noreferrer" className="btn-primary"><MessageCircle size={16} /> WhatsApp</a>
          )}
          {phone && <a href={`tel:${phone}`} className="btn-outline"><Phone size={16} /> {t("call_owner", lang)}</a>}
          {email && <a href={`mailto:${email}`} className="btn-outline"><Mail size={16} /> {t("email_owner", lang)}</a>}
        </div>
        <p className="mt-4 text-xs text-gray-400">
          {L("Mesej WhatsApp disediakan — anda perlu tekan Hantar dalam aplikasi WhatsApp.", "The WhatsApp message is prepared — you must press Send in the WhatsApp app.")}
        </p>
      </div>
    </div>
  );
}
