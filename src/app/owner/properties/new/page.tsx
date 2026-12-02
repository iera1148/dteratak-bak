import { getLang } from "@/lib/api";
import { t } from "@/lib/i18n";
import PropertyForm from "@/components/PropertyForm";

export default async function NewPropertyPage() {
  const lang = await getLang();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">{t("add_property", lang)}</h2>
      <PropertyForm lang={lang} />
    </div>
  );
}
