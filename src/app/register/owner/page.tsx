import { getLang } from "@/lib/api";
import PublicShell from "@/components/PublicShell";
import OwnerRegisterForm from "@/components/OwnerRegisterForm";

export const dynamic = "force-dynamic";

export default async function OwnerRegisterPage() {
  const lang = await getLang();
  return (
    <PublicShell>
      <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
        <OwnerRegisterForm lang={lang} />
      </div>
    </PublicShell>
  );
}
