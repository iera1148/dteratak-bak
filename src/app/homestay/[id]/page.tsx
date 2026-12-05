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
                <h2 className="text-lg font-bold text-[#123D32]">{lang === "en" ? "Nearby Places" : "Tempat Berhampiran"}</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {attractions.filter((a) => a.isPublished !== false).sort((x, y) => x.displayOrder - y.displayOrder).map((a) => {
                    const mapsUrl = a.latitude && a.longitude
                      ? `https://www.google.com/maps/dir/?api=1&destination=${a.latitude},${a.longitude}`
                      : a.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.address)}` : null;
                    return (
                      <div key={a.id} className="card p-4">
                        <p className="font-semibold text-[#123D32]">{a.attractionName}</p>
                        <p className="text-xs text-gray-500">{a.category}</p>
                        {(a.distanceKm !== null || a.travelMinutes !== null) && (
                          <p className="mt-1 text-sm text-gray-600">
                            {a.distanceKm !== null && <>{a.distanceKm < 1 ? `${Math.round(a.distanceKm * 1000)} m` : `${a.distanceKm.toFixed(1)} km`} {L("jarak", "away")}</>}
                            {a.distanceKm !== null && a.travelMinutes !== null && " · "}
                            {a.travelMinutes !== null && <>{L("±", "≈")} {a.travelMinutes < 60 ? `${a.travelMinutes} ${L("minit", a.travelMinutes === 1 ? "minute" : "minutes")}` : `${Math.floor(a.travelMinutes / 60)} ${L("jam", "h")} ${a.travelMinutes % 60 ? `${a.travelMinutes % 60} ${L("minit", "m")}` : ""}`} {a.travelMode === "WALKING" ? L("berjalan kaki", "on foot") : L("dengan kereta", "by car")}</>}
                          </p>
                        )}
                        {a.description && <p className="mt-1 text-sm text-gray-600">{a.description}</p>}
                        {mapsUrl && <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#145C43] hover:underline">{L("Lihat Arah", "View Directions")} →</a>}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-gray-400">
                  {L("Jarak dan masa perjalanan adalah anggaran dan mungkin berbeza mengikut laluan serta keadaan trafik.", "Distances and travel times are estimates and may vary depending on routes and traffic conditions.")}
                </p>
              </section>
            )}

            {property.latitude && property.longitude && (
              <section>
                <h2 className="text-lg font-bold text-[#123D32]">{L("Lokasi", "Location")}</h2>
                <div className="mt-3 overflow-hidden rounded-xl border" style={{ zIndex: 0 }}>
                  <iframe
                    title={L("Peta lokasi", "Location map")}
                    width="100%"
                    height="300"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${property.longitude - 0.01},${property.latitude - 0.008},${property.longitude + 0.01},${property.latitude + 0.008}&layer=mapnik&marker=${property.latitude},${property.longitude}`}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${property.latitude},${property.longitude}`} target="_blank" rel="noreferrer" className="btn-outline !py-2 text-sm">
                    {L("Dapatkan Arah (Google)", "Get Directions (Google)")}
                  </a>
                  <a href={`https://waze.com/ul?ll=${property.latitude},${property.longitude}&navigate=yes`} target="_blank" rel="noreferrer" className="btn-outline !py-2 text-sm">
                    {L("Buka Waze", "Open in Waze")}
                  </a>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${property.latitude},${property.longitude}`} target="_blank" rel="noreferrer" className="btn-outline !py-2 text-sm">
                    {L("Buka Google Maps", "Open in Google Maps")}
                  </a>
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
