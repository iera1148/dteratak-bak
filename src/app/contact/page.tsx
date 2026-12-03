import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { waLink } from "@/lib/utils";
import PublicShell from "@/components/PublicShell";
import ContactWhatsAppButton from "@/components/ContactWhatsAppButton";
import { MessageCircle, Phone, Mail, MapPin, Clock, Facebook, Instagram, Music2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  // designated D'Teratak Bak business contact profile (first owner with a profile)
  const profile = await prisma.businessProfile.findFirst({
    where: { owner: { role: "OWNER" } },
    include: { owner: { select: { fullName: true } } },
    orderBy: { createdAt: "asc" },
  });

  const name = profile?.displayName || profile?.owner.fullName || "";
  const whatsapp = profile?.showWhatsapp && profile?.whatsapp ? profile.whatsapp : null;
  const phone = profile?.showPhone && profile?.phone ? profile.phone : null;
  const email = profile?.showEmail && profile?.email ? profile.email : null;
  const address = profile?.showAddress && profile?.businessAddress ? profile.businessAddress : null;
  const maps = profile?.showMaps && profile?.mapsUrl ? profile.mapsUrl : null;
  const hours = profile?.showHours && profile?.operatingHours ? profile.operatingHours : null;
  const socials = profile?.showSocial
    ? [
        profile.facebookUrl && { icon: Facebook, url: profile.facebookUrl, label: "Facebook" },
        profile.instagramUrl && { icon: Instagram, url: profile.instagramUrl, label: "Instagram" },
        profile.tiktokUrl && { icon: Music2, url: profile.tiktokUrl, label: "TikTok" },
      ].filter(Boolean) as { icon: any; url: string; label: string }[]
    : [];

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{L("Hubungi Kami", "Contact Us")}</h1>
        <p className="mt-3 leading-relaxed text-gray-700">
          {L(
            "Kami sedia membantu anda mendapatkan penginapan yang selesa dan memenuhi keperluan anda. Sama ada anda mempunyai pertanyaan mengenai tempahan homestay, ketersediaan rumah sewa atau perkhidmatan kami, jangan teragak-agak untuk menghubungi pihak D'Teratak Bak.",
            "We are here to help you find comfortable accommodation that suits your needs. Whether you have questions about homestay reservations, rental property availability or our services, feel free to contact D'Teratak Bak."
          )}
        </p>
        <p className="mt-2 text-gray-700">{L("Kami berbesar hati untuk membantu anda.", "We look forward to assisting you.")}</p>

        <div className="card mt-8 overflow-hidden">
          {/* profile header */}
          <div className="flex items-center gap-4 border-b border-gray-100 bg-[#E8F4EC]/40 p-6">
            {profile?.profilePhotoPath ? (
              <img src={`/api/files/business-profile?path=${encodeURIComponent(profile.profilePhotoPath)}`} alt={name} className="h-16 w-16 rounded-full border object-cover" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#145C43]/10 text-2xl font-bold text-[#145C43]">
                {name ? name.charAt(0) : "D"}
              </div>
            )}
            <div>
              <p className="text-lg font-bold text-[#123D32]">{name || "D'Teratak Bak"}</p>
              <p className="text-sm text-gray-500">{profile?.businessName || "D'Teratak Bak"} — {L("Tempat Selesa, Urusan Lebih Mudah.", "Tempat Selesa, Urusan Lebih Mudah.")}</p>
              {profile?.shortDescription && <p className="mt-1 text-sm text-gray-600">{profile.shortDescription}</p>}
            </div>
          </div>

          <div className="space-y-4 p-6">
            {/* WhatsApp — prominent */}
            {whatsapp && (
              <div>
                <ContactWhatsAppButton phone={whatsapp} lang={lang} />
                <p className="mt-2 text-xs text-gray-400">
                  {L("Mesej disediakan automatik — anda boleh mengeditnya sebelum menekan Hantar dalam WhatsApp.", "The message is prepared automatically — you can edit it before pressing Send in WhatsApp.")}
                </p>
              </div>
            )}

            <div className="space-y-2 text-sm">
              {phone && (
                <p className="flex items-center gap-3">
                  <Phone size={16} className="text-[#145C43]" />
                  <a href={`tel:+6${phone.replace(/[\s-]/g, "").replace(/^0/, "")}`} className="font-medium text-gray-700 hover:underline">{phone}</a>
                  <span className="text-xs text-gray-400">{L("Telefon / telefon", "Call")}</span>
                </p>
              )}
              {email && (
                <p className="flex items-center gap-3">
                  <Mail size={16} className="text-[#145C43]" />
                  <a href={`mailto:${email}`} className="font-medium text-gray-700 hover:underline">{email}</a>
                  <span className="text-xs text-gray-400">{L("E-mel", "Email")}</span>
                </p>
              )}
              {address && (
                <p className="flex items-start gap-3">
                  <MapPin size={16} className="mt-0.5 text-[#145C43]" />
                  <span className="text-gray-700">{address}</span>
                </p>
              )}
              {hours && (
                <p className="flex items-center gap-3">
                  <Clock size={16} className="text-[#145C43]" />
                  <span className="text-gray-700">{hours}</span>
                </p>
              )}
            </div>

            {maps && (
              <a href={maps} target="_blank" rel="noreferrer" className="btn-outline !py-2 text-sm inline-flex">
                <MapPin size={15} /> {L("Dapatkan Arah", "Get Directions")}
              </a>
            )}

            {socials.length > 0 && (
              <div className="flex gap-3 pt-2">
                {socials.map((s) => (
                  <a key={s.label} href={s.url} target="_blank" rel="noreferrer" aria-label={s.label}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-[#E8F4EC] hover:text-[#145C43]">
                    <s.icon size={18} />
                  </a>
                ))}
              </div>
            )}

            {!whatsapp && !phone && !email && (
              <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                {L(
                  "Maklumat hubungan awam belum dikonfigurasi oleh pemilik. Sila hubungi pemilik homestay secara langsung melalui halaman homestay berkenaan.",
                  "Public contact information has not been configured by the owner yet. Please contact homestay owners directly through each homestay's detail page."
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
