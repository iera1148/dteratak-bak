import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { t, tf, fmtMYR, fmtDate, type Lang } from "@/lib/i18n";
import { haversineKm, waLink, parseFacilities } from "@/lib/utils";
import PublicShell from "@/components/PublicShell";
import Gallery from "@/components/Gallery";
import BookingForm from "@/components/BookingForm";
import { notFound } from "next/navigation";
import { BedDouble, Bath, Users, MapPin, Clock, MessageCircle, Phone, Mail, Landmark } from "lucide-react";

export const dynamic = "force-dynamic";

const ATTRACTION_CATEGORIES = ["TOURIST", "RESTAURANT", "SHOPPING", "HOSPITAL", "UNIVERSITY", "MOSQUE", "TRANSPORT", "RECREATION"];

export default async function HomestayDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = await getLang();

  const property = await prisma.property.findUnique({
    where: { id },
    include: {
      images: { orderBy: { displayOrder: "asc" } },
      contact: true,
      attractions: true,
      paymentSetting: true,
      availability: { where: { status: { in: ["CONFIRMED", "RESERVED", "BLOCKED"] }, endDate: { gte: new Date() } } },
    },
  });

  if (!property || property.propertyType !== "HOMESTAY" || property.status !== "PUBLISHED") notFound();

  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const facilities = parseFacilities(property.facilities);
  const description = lang === "en" ? property.descriptionEn || property.descriptionBm : property.descriptionBm || property.descriptionEn;
  const houseRules = lang === "en" ? property.houseRulesEn || property.houseRulesBm : property.houseRulesBm || property.houseRulesEn;
  const contact = property.contact;
  const publicContact = contact?.publicContactEnabled;
  const waNumber = contact?.whatsappNumber || contact?.phoneNumber;
  const enquiryMsg = lang === "en"
    ? `Hello! I am interested in ${property.propertyName} listed on D'Teratak Bak. I would like to know more about this accommodation. Thank you.`
    : `Salam sejahtera! Saya berminat dengan ${property.propertyName} yang disenaraikan di D'Teratak Bak. Saya ingin mendapatkan maklumat lanjut mengenai penginapan ini. Terima kasih.`;

  const attractions = property.attractions.map((a) => ({
    ...a,
    distanceKm:
      property.latitude && property.longitude && a.latitude && a.longitude
        ? haversineKm(property.latitude, property.longitude, a.latitude, a.longitude)
        : null,
  }));

  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{property.propertyName}</h1>
        <p className="mt-1 flex items-center gap-1 text-gray-500"><MapPin size={15} /> {property.address}, {property.postcode ? `${property.postcode} ` : ""}{property.city}, {property.state}</p>

        <div className="mt-6">
          <Gallery images={property.images} propertyName={property.propertyName} />
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
          {/* Left column */}
          <div className="space-y-8">
            <div className="flex flex-wrap gap-4">
              <span className="badge bg-[#E8F4EC] text-[#145C43]"><BedDouble size={14} className="mr-1" /> {property.bedrooms} {t("bedrooms", lang)}</span>
              <span className="badge bg-[#E8F4EC] text-[#145C43]"><Bath size={14} className="mr-1" /> {property.bathrooms} {t("bathrooms", lang)}</span>
              <span className="badge bg-[#E8F4EC] text-[#145C43]"><Users size={14} className="mr-1" /> {property.guestCapacity} {t("max_guests", lang)}</span>
              <span className="badge bg-[#C5A46D]/15 text-[#8a6d3b]">{fmtMYR(property.pricePerNight || 0)} / {t("per_night", lang)}</span>
            </div>

            <section>
              <h2 className="text-lg font-bold text-[#123D32]">{t("description", lang)}</h2>
              <p className="mt-2 whitespace-pre-line text-gray-700">{description || L("Tiada penerangan.", "No description.")}</p>
            </section>

            {facilities.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-[#123D32]">{t("facilities", lang)}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {facilities.map((f) => (
                    <span key={f} className="badge bg-gray-100 text-gray-700">{f}</span>
                  ))}
                </div>
              </section>
            )}

            {houseRules && (
              <section>
                <h2 className="text-lg font-bold text-[#123D32]">{t("house_rules", lang)}</h2>
                <p className="mt-2 whitespace-pre-line text-gray-700">{houseRules}</p>
              </section>
            )}

            <section>
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#123D32]"><Clock size={18} /> {L("Daftar Masuk / Keluar", "Check-in / Check-out")}</h2>
              <p className="mt-2 text-gray-700">
                {L("Daftar masuk:", "Check-in:")}: <b>{property.checkInTime || "15:00"}</b> · {L("Daftar keluar:", "Check-out:")}: <b>{property.checkOutTime || "12:00"}</b>
                {property.minStayNights > 1 && <> · {L("Penginapan minimum", "Minimum stay")}: <b>{property.minStayNights} {L("malam", "night(s)")}</b></>}
              </p>
            </section>

            {property.availability.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-[#123D32]">{L("Tarikh Tidak Tersedia", "Unavailable Dates")}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {property.availability.map((a) => (
                    <span key={a.id} className="badge bg-red-50 text-red-600">
                      {fmtDate(a.startDate, lang)} → {fmtDate(new Date(a.endDate.getTime() - 86400000), lang)}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {attractions.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-[#123D32]">{t("nearby_attractions", lang)}</h2>
                <div className="mt-3 space-y-3">
                  {attractions.map((a) => (
                    <div key={a.id} className="card flex items-start justify-between p-4">
                      <div>
                        <p className="font-semibold text-[#123D32]">{a.attractionName}</p>
                        <p className="text-sm text-gray-500">{a.category}{a.address ? ` · ${a.address}` : ""}</p>
                        {a.description && <p className="mt-1 text-sm text-gray-600">{a.description}</p>}
                      </div>
                      <div className="text-right">
                        {a.distanceKm !== null && (
                          <span className="badge bg-[#E8F4EC] text-[#145C43]">{a.distanceKm.toFixed(1)} {t("distance_km", lang)}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {publicContact && waNumber && (
              <section className="card p-6">
                <h2 className="text-lg font-bold text-[#123D32]">{t("contact_owner", lang)}</h2>
                <p className="mt-1 text-sm text-gray-500">
                  {contact?.hostDisplayName || ""} {contact?.contactHours ? `· ${contact.contactHours}` : ""}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {waNumber && (
                    <a href={waLink(waNumber, enquiryMsg)} target="_blank" rel="noreferrer" className="btn-primary">
                      <MessageCircle size={16} /> {t("whatsapp_owner", lang)}
                    </a>
                  )}
                  {contact?.phoneNumber && (
                    <a href={`tel:${contact.phoneNumber}`} className="btn-outline"><Phone size={16} /> {t("call_owner", lang)}</a>
                  )}
                  {contact?.businessEmail && (
                    <a href={`mailto:${contact.businessEmail}`} className="btn-outline"><Mail size={16} /> {t("email_owner", lang)}</a>
                  )}
                </div>
              </section>
            )}
          </div>

          {/* Right column — booking */}
          <div>
            <BookingForm
              propertyId={property.id}
              pricePerNight={property.pricePerNight || 0}
              cleaningFee={property.cleaningFee || 0}
              guestCapacity={property.guestCapacity}
              minStay={property.minStayNights}
              lang={lang}
            />
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
