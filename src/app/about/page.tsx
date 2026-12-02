import { getLang } from "@/lib/api";
import { t } from "@/lib/i18n";
import PublicShell from "@/components/PublicShell";
import { Target, Compass } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const lang = await getLang();
  const about = t("about_title", lang) && lang === "en" ? (t as any)("about_body_bm", "en") : t("about_body_bm" as any, lang as any);
  const aboutBody = require("@/lib/i18n").dict.about_body_bm[lang];
  const mission = require("@/lib/i18n").dict.mission_items[lang];
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl px-4 py-14">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{t("about_title", lang)}</h1>
        <div className="card mt-6 p-8">
          <p className="whitespace-pre-line leading-relaxed text-gray-700">{aboutBody}</p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="card p-8">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#145C43]/10 text-[#145C43]"><Compass size={22} /></div>
            <h2 className="text-lg font-bold text-[#123D32]">{t("vision_title", lang)}</h2>
            <p className="mt-2 text-gray-700">{t("vision_body", lang)}</p>
          </div>
          <div className="card p-8">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#C5A46D]/15 text-[#C5A46D]"><Target size={22} /></div>
            <h2 className="text-lg font-bold text-[#123D32]">{t("mission_title", lang)}</h2>
            <ul className="mt-2 space-y-2 text-gray-700">
              {mission.map((m: string, i: number) => (
                <li key={i} className="flex gap-2 text-sm"><span className="text-[#C5A46D]">•</span> {m}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
