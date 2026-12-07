import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import OwnerSidebar from "@/components/OwnerSidebar";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "OWNER") redirect("/tenant");

  const unread = await prisma.notification.count({ where: { recipientProfileId: user.id, isRead: false } });
  const lang = await getLang();

  return (
    <div className="min-h-screen bg-[#FAF8F2]">
      <OwnerSidebar lang={lang} fullName={user.fullName} unread={unread} isAdmin={user.isAdmin} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-100 bg-white px-4 pl-16 lg:pl-8">
          <h1 className="text-lg font-bold text-[#123D32]">{lang === "en" ? "Owner Dashboard" : "Papan Pemuka Pemilik"}</h1>
          <LanguageSwitcher lang={lang} />
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
