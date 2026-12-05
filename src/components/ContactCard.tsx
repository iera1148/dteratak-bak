import Link from "next/link";
import { Phone, Mail, MessageCircle, Pencil } from "lucide-react";
import { fmtDate, type Lang } from "@/lib/i18n";

export function ContactCard({
  lang,
  profile,
}: {
  lang: Lang;
  profile: {
    displayName: string; businessName: string; phone: string; whatsapp: string; email: string;
    updatedAt: Date; isPlatformContact: boolean;
    showPhone: boolean; showWhatsapp: boolean; showEmail: boolean;
  } | null;
}) {
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-[#123D32]">{L("Maklumat Hubungan", "Contact Information")}</h2>
          {profile && (profile.displayName || profile.phone || profile.email) ? (
            <div className="mt-2 space-y-1 text-sm text-gray-600">
              <p className="font-semibold text-[#123D32]">{profile.displayName || profile.businessName || "D'Teratak Bak"}</p>
              {profile.showPhone && profile.phone && (
                <p className="flex items-center gap-2"><Phone size={13} /> {profile.phone}</p>
              )}
              {profile.showWhatsapp && profile.whatsapp && (
                <p className="flex items-center gap-2"><MessageCircle size={13} /> {profile.whatsapp} (WhatsApp)</p>
              )}
              {profile.showEmail && profile.email && (
                <p className="flex items-center gap-2"><Mail size={13} /> {profile.email}</p>
              )}
              <p className="text-xs text-gray-400">
                {L("Kemas kini terakhir", "Last updated")}: {fmtDate(profile.updatedAt, lang)}
                {profile.isPlatformContact && ` · ${L("profil rasmi Hubungi Kami", "official Contact Us profile")}`}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-gray-500">
              {L("Maklumat hubungan belum ditetapkan.", "Contact information has not been set yet.")}
            </p>
          )}
        </div>
        <Link href="/owner/contact-info" className="btn-outline !py-2 text-sm">
          <Pencil size={14} /> {L("Edit Maklumat Hubungan", "Edit Contact Information")}
        </Link>
      </div>
    </div>
  );
}
