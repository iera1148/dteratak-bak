import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import ProfileSettings from "@/components/ProfileSettings";
import BusinessProfileForm from "@/components/BusinessProfileForm";
import DangerZone from "@/components/DangerZone";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function OwnerSettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const businessProfile = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold text-[#123D32]">{lang === "en" ? "Settings" : "Tetapan"}</h2>

      <div>
        <h3 className="mb-3 text-lg font-bold text-[#123D32]">{lang === "en" ? "Business Profile & Contact Information" : "Profil Perniagaan & Maklumat Hubungan"}</h3>
        <p className="mb-4 text-sm text-gray-500">{lang === "en" ? "This information appears on the public Contact Us page." : "Maklumat ini dipaparkan di halaman awam Hubungi Kami."}</p>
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
            showSocial: businessProfile.showSocial,
            isPlatformContact: businessProfile.isPlatformContact,
          } : null}
          ownerDefaults={{ fullName: user.fullName, email: user.email, phone: user.phone || "" }}
        />
      </div>

      <div className="border-t border-gray-200 pt-8">
        <h3 className="mb-3 text-lg font-bold text-[#123D32]">{lang === "en" ? "Account" : "Akaun"}</h3>
        <ProfileSettings lang={lang} user={{ fullName: user.fullName, email: user.email, phone: user.phone, preferredLanguage: user.preferredLanguage }} />
      </div>

      <DangerZone lang={lang} role="OWNER" />
    </div>
  );
}
