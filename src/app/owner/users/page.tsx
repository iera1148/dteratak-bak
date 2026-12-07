import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { redirect } from "next/navigation";
import UsersAdminTable from "@/components/UsersAdminTable";
import { ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OwnerUsersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // Admin-only access; ordinary owners are redirected
  if (!user.isAdmin) redirect("/owner");
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-xl font-bold text-[#123D32]">
        <ShieldCheck size={20} className="text-[#145C43]" /> {L("Pengurusan Akaun Pengguna", "User Account Management")}
      </h2>
      <p className="text-sm text-gray-500">
        {L(
          "Modul khusus administrator. Semua tindakan sensitif direkod dalam log audit.",
          "Administrator-only module. All sensitive actions are recorded in the audit log."
        )}
      </p>
      <UsersAdminTable lang={lang} currentUserId={user.id} />
    </div>
  );
}
