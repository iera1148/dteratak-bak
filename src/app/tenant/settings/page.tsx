import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import ProfileSettings from "@/components/ProfileSettings";
import DangerZone from "@/components/DangerZone";

export const dynamic = "force-dynamic";

export default async function TenantSettingsPage() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { user } = ctx;
  const lang = await getLang();
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{lang === "en" ? "Profile Settings" : "Tetapan Profil"}</h2>
      <ProfileSettings lang={lang} user={{ fullName: user.fullName, email: user.email, phone: user.phone, preferredLanguage: user.preferredLanguage }} />
      <DangerZone lang={lang} role="TENANT" />
    </div>
  );
}
