import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import ProfileSettings from "@/components/ProfileSettings";

export const dynamic = "force-dynamic";

export default async function OwnerSettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{lang === "en" ? "Settings" : "Tetapan"}</h2>
      <ProfileSettings lang={lang} user={{ fullName: user.fullName, email: user.email, phone: user.phone, preferredLanguage: user.preferredLanguage }} />
    </div>
  );
}
