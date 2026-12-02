import { getLang } from "@/lib/api";
import { t } from "@/lib/i18n";
import PublicShell from "@/components/PublicShell";
import TrackLookup from "@/components/TrackLookup";

export const dynamic = "force-dynamic";

export default async function TrackPage() {
  const lang = await getLang();
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{t("track_title", lang)}</h1>
          <p className="mt-2 text-gray-600">{t("track_desc", lang)}</p>
        </div>
        <TrackLookup lang={lang} />
      </div>
    </PublicShell>
  );
}
