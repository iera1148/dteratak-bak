import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t } from "@/lib/i18n";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PropertyForm from "@/components/PropertyForm";
import PhotoManager from "@/components/PhotoManager";
import AttractionManager from "@/components/AttractionManager";
import PaymentSettingsForm from "@/components/PaymentSettingsForm";
import PublishControls from "@/components/PublishControls";

export const dynamic = "force-dynamic";

export default async function EditPropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const property = await prisma.property.findFirst({
    where: { id, ownerId: user.id },
    include: { images: { orderBy: { displayOrder: "asc" } }, attractions: { orderBy: { displayOrder: "asc" } }, contact: true, paymentSetting: true },
  });
  if (!property) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/owner/properties" className="mb-1 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#145C43]">
            <ArrowLeft size={14} /> {t("od_properties", lang)}
          </Link>
          <h2 className="text-xl font-bold text-[#123D32]">{property.propertyName}</h2>
        </div>
        <PublishControls propertyId={property.id} status={property.status} lang={lang} />
      </div>

      <PhotoManager propertyId={property.id} images={property.images} lang={lang} />
      <PropertyForm key={property.updatedAt.toISOString()} lang={lang} existing={property} attractions={property.attractions} />
      <AttractionManager propertyId={property.id} attractions={property.attractions} lang={lang} />
      <PaymentSettingsForm lang={lang} propertyId={property.id} setting={property.paymentSetting} contact={property.contact} />
    </div>
  );
}
