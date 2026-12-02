import PublicNav from "@/components/PublicNav";
import PublicFooter from "@/components/PublicFooter";
import { getLang } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const user = await getSessionUser();
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav lang={lang} sessionRole={user?.role ?? null} />
      <main className="flex-1">{children}</main>
      <PublicFooter lang={lang} />
    </div>
  );
}
