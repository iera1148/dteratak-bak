import { getLang } from "@/lib/api";
import PublicShell from "@/components/PublicShell";
import TenantRegisterForm from "@/components/TenantRegisterForm";

export const dynamic = "force-dynamic";

export default async function TenantRegisterPage() {
  const lang = await getLang();
  return (
    <PublicShell>
      <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
        <TenantRegisterForm lang={lang} />
      </div>
    </PublicShell>
  );
}
