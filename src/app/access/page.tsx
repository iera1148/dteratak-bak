import { getLang } from "@/lib/api";
import { t } from "@/lib/i18n";
import PublicShell from "@/components/PublicShell";
import Link from "next/link";
import { Home, KeyRound } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AccessPage() {
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="text-center">
          <img src="/logo-stacked.png" alt="D'Teratak Bak" className="mx-auto h-24 w-auto" />
          <h1 className="mt-6 text-2xl font-bold text-[#123D32]">{L("Akses Akaun", "Account Access")}</h1>
          <p className="mt-2 text-gray-600">
            {L("Pilih jenis akaun anda untuk mula menggunakan D'Teratak Bak.", "Choose your account type to get started with D'Teratak Bak.")}
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <Link href="/register/owner" className="card group p-6 text-center transition hover:shadow-md">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#145C43]/10 text-[#145C43]"><Home size={26} /></div>
            <h2 className="font-bold text-[#123D32]">{L("Daftar sebagai Pemilik", "Register as Owner")}</h2>
            <p className="mt-2 text-sm text-gray-500">{L("Urus homestay, penyewa dan kewangan.", "Manage homestays, tenants and finances.")}</p>
          </Link>
          <Link href="/register/tenant" className="card group p-6 text-center transition hover:shadow-md">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#C5A46D]/15 text-[#C5A46D]"><KeyRound size={26} /></div>
            <h2 className="font-bold text-[#123D32]">{L("Daftar sebagai Penyewa", "Register as Tenant")}</h2>
            <p className="mt-2 text-sm text-gray-500">{L("Perlukan PIN jemputan daripada pemilik.", "Requires an invitation PIN from your owner.")}</p>
          </Link>
          <Link href="/login" className="card group p-6 text-center transition hover:shadow-md">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F4EC] text-[#123D32] text-xl font-bold">→</div>
            <h2 className="font-bold text-[#123D32]">{L("Log Masuk", "Login")}</h2>
            <p className="mt-2 text-sm text-gray-500">{L("Sudah berdaftar? Log masuk di sini.", "Already registered? Sign in here.")}</p>
          </Link>
        </div>
        <p className="mt-8 text-center text-sm text-gray-500">
          {t("nav_track", lang)}? <Link href="/track" className="font-semibold text-[#145C43] hover:underline">{L("Semak tempahan anda tanpa akaun.", "Track your booking without an account.")}</Link>
        </p>
      </div>
    </PublicShell>
  );
}
