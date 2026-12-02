import { getLang } from "@/lib/api";
import PublicShell from "@/components/PublicShell";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const lang = await getLang();
  return (
    <PublicShell>
      <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
        <LoginForm lang={lang} />
      </div>
    </PublicShell>
  );
}
