import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { t, fmtMYR, type Lang } from "@/lib/i18n";
import PublicShell from "@/components/PublicShell";
import { BedDouble, Bath, Users, MapPin, Search, Home } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function HomestayListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; guests?: string; checkin?: string; checkout?: string; minPrice?: string; maxPrice?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const lang = await getLang();

  const q = (sp.q || "").trim();
  const guests = parseInt(sp.guests || "") || 0;
  const minPrice = parseFloat(sp.minPrice || "") || undefined;
  const maxPrice = parseFloat(sp.maxPrice || "") || undefined;

  let where: any = {
    propertyType: "HOMESTAY",
    status: "PUBLISHED",
  };
  if (q) {
    where.OR = [
      { propertyName: { contains: q } },
      { city: { contains: q } },
      { state: { contains: q } },
      { address: { contains: q } },
    ];
  }
  if (guests > 0) where.guestCapacity = { gte: guests };
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.pricePerNight = {};
    if (minPrice !== undefined) where.pricePerNight.gte = minPrice;
    if (maxPrice !== undefined) where.pricePerNight.lte = maxPrice;
  }

  let orderBy: any = { createdAt: "desc" };
  if (sp.sort === "price_asc") orderBy = { pricePerNight: "asc" };
  if (sp.sort === "price_desc") orderBy = { pricePerNight: "desc" };

  // Fetch only the cover image for listing cards (1 image per property, not all 10)
  const properties = await prisma.property.findMany({
    where,
    include: { images: { where: { isCover: true }, take: 1 } },
    orderBy,
  });

  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-10">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{t("nav_homestay", lang)}</h1>

        {/* Filters */}
        <form className="card mt-6 grid grid-cols-1 gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end">
          <div>
            <label className="label">{t("search_location", lang)}</label>
            <input name="q" defaultValue={q} className="input" />
          </div>
          <div>
            <label className="label">{t("search_guests", lang)}</label>
            <input name="guests" type="number" min={1} defaultValue={sp.guests || ""} className="input" />
          </div>
          <div>
            <label className="label">RM ({lang === "bm" ? "min" : "min"})</label>
            <input name="minPrice" type="number" min={0} defaultValue={sp.minPrice || ""} className="input" />
          </div>
          <div>
            <label className="label">RM ({lang === "bm" ? "max" : "max"})</label>
            <input name="maxPrice" type="number" min={0} defaultValue={sp.maxPrice || ""} className="input" />
          </div>
          <button className="btn-primary h-[42px]"><Search size={16} /> {t("search_btn", lang)}</button>
        </form>

        <div className="mt-4 flex items-center gap-2 text-sm">
          <span className="text-gray-500">{lang === "bm" ? "Susun:" : "Sort:"}</span>
          {[
            { key: "", label: lang === "bm" ? "Terbaharu" : "Latest" },
            { key: "price_asc", label: lang === "bm" ? "Harga rendah → tinggi" : "Price: low → high" },
            { key: "price_desc", label: lang === "bm" ? "Harga tinggi → rendah" : "Price: high → low" },
          ].map((s) => {
            const params = new URLSearchParams();
            if (q) params.set("q", q);
            if (sp.guests) params.set("guests", sp.guests);
            if (sp.minPrice) params.set("minPrice", sp.minPrice);
            if (sp.maxPrice) params.set("maxPrice", sp.maxPrice);
            if (s.key) params.set("sort", s.key);
            return (
              <Link key={s.key} href={`/homestay?${params.toString()}`}
                className={`rounded-full px-3 py-1 ${sp.sort === s.key ? "bg-[#145C43] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                {s.label}
              </Link>
            );
          })}
        </div>

        {properties.length === 0 ? (
          <div className="mt-16 text-center text-gray-500">
            <Home className="mx-auto mb-3" size={36} />
            {t("no_results", lang)}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((p) => {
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
                      <span className="inline-flex items-center gap-1"><BedDouble size={14} /> {p.bedrooms}</span>
                      <span className="inline-flex items-center gap-1"><Bath size={14} /> {p.bathrooms}</span>
                      <span className="inline-flex items-center gap-1"><Users size={14} /> {p.guestCapacity}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
