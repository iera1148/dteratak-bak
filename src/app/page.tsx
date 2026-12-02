import Link from "next/link";
import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { t, tf, fmtMYR, type Lang } from "@/lib/i18n";
import PublicShell from "@/components/PublicShell";
import { BedDouble, Bath, Users, MapPin, Search, Sparkles, MapPinned, Info, MousePointerClick, Home, KeyRound } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const lang = await getLang();
  const featured = await prisma.property.findMany({
    where: { propertyType: "HOMESTAY", status: "PUBLISHED" },
    include: { images: { orderBy: { displayOrder: "asc" } }, contact: true },
    orderBy: { createdAt: "desc" },
    take: 6,
  });

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#123D32]">
        <div className="absolute inset-0">
          <img src="/hero.jpg" alt="" className="h-full w-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#123D32]/90 via-[#123D32]/70 to-transparent" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-24 md:py-32">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-[#E8F4EC] backdrop-blur">
              <Sparkles size={14} /> D&apos;Teratak Bak · {t("footer_tagline", lang)}
            </p>
            <h1 className="text-3xl font-bold leading-tight text-white md:text-5xl">{t("hero_title", lang)}</h1>
            <p className="mt-4 text-base text-[#CDE3D6] md:text-lg">{t("hero_desc", lang)}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/homestay" className="btn-gold !px-7 !py-3 text-base">
                {t("hero_cta", lang)}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Search */}
      <section className="relative z-10 mx-auto -mt-10 max-w-5xl px-4">
        <form action="/homestay" method="get" className="card grid grid-cols-1 gap-4 rounded-2xl p-5 shadow-lg md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end">
          <div>
            <label className="label">{t("search_location", lang)}</label>
            <input name="q" className="input" placeholder={t("search_location", lang)} />
          </div>
          <div>
            <label className="label">{t("search_checkin", lang)}</label>
            <input name="checkin" type="date" className="input" />
          </div>
          <div>
            <label className="label">{t("search_checkout", lang)}</label>
            <input name="checkout" type="date" className="input" />
          </div>
          <div>
            <label className="label">{t("search_guests", lang)}</label>
            <input name="guests" type="number" min={1} className="input" placeholder="2" />
          </div>
          <button type="submit" className="btn-primary h-[42px] md:w-auto">
            <Search size={16} /> {t("search_btn", lang)}
          </button>
        </form>
      </section>

      {/* Featured homestays */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-[#123D32] md:text-3xl">{t("featured_title", lang)}</h2>
          <p className="mt-2 text-gray-600">{t("featured_sub", lang)}</p>
        </div>
        {featured.length === 0 ? (
          <p className="text-center text-gray-500">{t("no_results", lang)}</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => {
              const cover = p.images.find((i) => i.isCover) || p.images[0];
              return (
                <Link key={p.id} href={`/homestay/${p.id}`} className="card group overflow-hidden transition hover:shadow-md">
                  <div className="relative h-52 overflow-hidden bg-[#E8F4EC]">
                    {cover ? (
                      <img src={`/api/files/property-images?path=${encodeURIComponent(cover.storagePath)}`} alt={p.propertyName} className="h-full w-full object-cover transition group-hover:scale-105" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[#87A98C]"><Home size={40} /></div>
                    )}
                    <span className="absolute bottom-3 right-3 rounded-full bg-[#145C43] px-3 py-1 text-sm font-bold text-white">
                      {fmtMYR(p.pricePerNight || 0)} <span className="font-normal">/{t("per_night", lang)}</span>
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="font-bold text-[#123D32]">{p.propertyName}</h3>
                    <p className="mt-1 flex items-center gap-1 text-sm text-gray-500"><MapPin size={14} /> {p.city}, {p.state}</p>
                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-600">
                      <span className="inline-flex items-center gap-1"><BedDouble size={14} /> {p.bedrooms} {t("bedrooms", lang)}</span>
                      <span className="inline-flex items-center gap-1"><Bath size={14} /> {p.bathrooms} {t("bathrooms", lang)}</span>
                      <span className="inline-flex items-center gap-1"><Users size={14} /> {p.guestCapacity} {t("max_guests", lang)}</span>
                    </div>
                    <span className="mt-4 inline-block text-sm font-semibold text-[#145C43] group-hover:underline">{t("view_details", lang)} →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        <div className="mt-8 text-center">
          <Link href="/homestay" className="btn-outline">{t("hero_cta", lang)}</Link>
        </div>
      </section>

      {/* Why choose us */}
      <section className="bg-[#E8F4EC] py-16">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="mb-10 text-center text-2xl font-bold text-[#123D32] md:text-3xl">{t("why_title", lang)}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Home, tt: t("why_comfort_t", lang), dd: t("why_comfort_d", lang) },
              { icon: MapPinned, tt: t("why_location_t", lang), dd: t("why_location_d", lang) },
              { icon: Info, tt: t("why_info_t", lang), dd: t("why_info_d", lang) },
              { icon: MousePointerClick, tt: t("why_easy_t", lang), dd: t("why_easy_d", lang) },
            ].map(({ icon: Icon, tt, dd }) => (
              <div key={tt} className="card p-6 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#145C43]/10 text-[#145C43]">
                  <Icon size={24} />
                </div>
                <h3 className="font-bold text-[#123D32]">{tt}</h3>
                <p className="mt-2 text-sm text-gray-600">{dd}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <h2 className="mb-10 text-center text-2xl font-bold text-[#123D32] md:text-3xl">{t("services_title", lang)}</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card flex flex-col p-8">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#145C43]/10 text-[#145C43]"><Home size={24} /></div>
            <h3 className="text-xl font-bold text-[#123D32]">{t("nav_homestay", lang)}</h3>
            <p className="mt-2 flex-1 text-gray-600">{t("svc_homestay_d", lang)}</p>
            <Link href="/homestay" className="btn-primary mt-6 self-start">{t("hero_cta", lang)}</Link>
          </div>
          <div className="card flex flex-col p-8">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#C5A46D]/15 text-[#C5A46D]"><KeyRound size={24} /></div>
            <h3 className="text-xl font-bold text-[#123D32]">{t("nav_rental", lang)}</h3>
            <p className="mt-2 flex-1 text-gray-600">{t("svc_rental_d", lang)}</p>
            <Link href="/access" className="btn-gold mt-6 self-start">{t("svc_rental_cta", lang)}</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
