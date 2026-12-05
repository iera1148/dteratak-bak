import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { redirect } from "next/navigation";
import BusinessProfileForm from "@/components/BusinessProfileForm";

export const dynamic = "force-dynamic";

export default async function OwnerContactInfoPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") redirect("/login");
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const businessProfile = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{L("Maklumat Hubungan", "Contact Information")}</h2>
      <p className="text-sm text-gray-500">
        {L(
          "Maklumat ini dipaparkan di halaman awam Hubungi Kami, footer dan butang hubungan. Kemas kini akan berkuat kuasa serta-merta.",
          "This information appears on the public Contact Us page, footer and contact buttons. Updates apply immediately."
        )}
      </p>
      <BusinessProfileForm
        lang={lang}
        profile={businessProfile ? {
          displayName: businessProfile.displayName, businessName: businessProfile.businessName,
          phone: businessProfile.phone, whatsapp: businessProfile.whatsapp, email: businessProfile.email,
          businessAddress: businessProfile.businessAddress, mapsUrl: businessProfile.mapsUrl,
          operatingHours: businessProfile.operatingHours, facebookUrl: businessProfile.facebookUrl,
          instagramUrl: businessProfile.instagramUrl, tiktokUrl: businessProfile.tiktokUrl,
          profilePhotoPath: businessProfile.profilePhotoPath, shortDescription: businessProfile.shortDescription,
          showPhone: businessProfile.showPhone, showWhatsapp: businessProfile.showWhatsapp,
          showEmail: businessProfile.showEmail, showAddress: businessProfile.showAddress,
          showMaps: businessProfile.showMaps, showHours: businessProfile.showHours,
          showSocial: businessProfile.showSocial, isPlatformContact: businessProfile.isPlatformContact,
        } : null}
        ownerDefaults={{ fullName: user.fullName, email: user.email, phone: user.phone || "" }}
      />
    </div>
  );
}
