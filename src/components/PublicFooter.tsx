import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { prisma } from "@/lib/db";

export default async function PublicFooter({ lang }: { lang: Lang }) {
  const profile = await prisma.businessProfile.findFirst({
    where: { owner: { role: "OWNER" }, showEmail: true, email: { not: "" }, isPlatformContact: true },
    orderBy: { createdAt: "asc" },
  });
  return (
    <footer className="mt-16 bg-[#123D32] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <img src="/logo-horizontal.png" alt="D'Teratak Bak" className="mb-4 h-12 w-auto rounded bg-white/95 p-1" />
          <p className="text-sm text-[#CDE3D6]">{t("footer_desc", lang)}</p>
          <p className="mt-3 text-sm font-medium text-[#C5A46D]">{t("footer_tagline", lang)}</p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#C5A46D]">{t("footer_quick", lang)}</h4>
          <ul className="space-y-2 text-sm text-[#CDE3D6]">
            <li><Link href="/homestay" className="hover:underline">{t("nav_homestay", lang)}</Link></li>
            <li><Link href="/track" className="hover:underline">{t("nav_track", lang)}</Link></li>
            <li><Link href="/about" className="hover:underline">{t("nav_about", lang)}</Link></li>
            <li><Link href="/terms" className="hover:underline">{t("footer_terms", lang)}</Link></li>
            <li><Link href="/privacy" className="hover:underline">{t("footer_privacy", lang)}</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#C5A46D]">{t("footer_contact", lang)}</h4>
          <ul className="space-y-2 text-sm text-[#CDE3D6]">
            <li>D&apos;Teratak Bak</li>
            {profile?.email && <li><a href={`mailto:${profile.email}`} className="hover:underline">{profile.email}</a></li>}
            <li><Link href="/contact" className="hover:underline">{t("nav_contact", lang)}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-[#9FBFA9]">
        © {new Date().getFullYear()} D&apos;Teratak Bak. {t("footer_rights", lang)}
      </div>
    </footer>
  );
}
