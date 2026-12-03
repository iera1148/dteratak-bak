function L2(lang: 'bm'|'en', bm: string, en: string) { return lang === 'en' ? en : bm; }
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { fmtMYR, t } from "@/lib/i18n";
import Link from "next/link";
import { Plus, MapPin, Home, KeyRound } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import PropertyActions from "@/components/PropertyActions";

export const dynamic = "force-dynamic";

export default async function OwnerPropertiesPage({ searchParams }: { searchParams: Promise<{ status?: string; type?: string }> }) {
  const { status: statusFilter, type: typeFilter } = await searchParams;
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, ...(statusFilter ? { status: statusFilter } : { status: { not: "ARCHIVED" } }), ...(typeFilter ? { propertyType: typeFilter } : {}) },
    include: { images: { where: { isCover: true }, take: 1 }, tenancies: { where: { status: "ACTIVE" } }, _count: { select: { bookings: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#123D32]">{t("od_properties", lang)}</h2>
        <Link href="/owner/properties/new" className="btn-primary"><Plus size={16} /> {t("add_property", lang)}</Link>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {[
          ["", L2(lang, "Semua", "All")],
          ["PUBLISHED", L2(lang, "Diterbitkan", "Published")],
          ["UNAVAILABLE", L2(lang, "Nyahterbitkan", "Unpublished")],
          ["DRAFT", L2(lang, "Draf", "Draft")],
          ["ARCHIVED", L2(lang, "Arkib", "Archived")],
        ].map(([v, label]) => (
          <a key={v || "all"} href={`/owner/properties${v ? `?status=${v}` : ""}${typeFilter ? `${v ? "&" : "?"}type=${typeFilter}` : ""}`}
            className={`rounded-full px-3 py-1 ${((statusFilter || "") === v) ? "bg-[#145C43] text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}>
            {label}
          </a>
        ))}
        <span className="mx-2 text-gray-300">|</span>
        {[
          ["", L2(lang, "Semua Jenis", "All types")],
          ["HOMESTAY", t("homestay", lang)],
          ["RENTAL", t("rental", lang)],
        ].map(([v, label]) => (
          <a key={v || "alltype"} href={`/owner/properties${statusFilter ? `?status=${statusFilter}` : ""}${v ? `${statusFilter ? "&" : "?"}type=${v}` : ""}`}
            className={`rounded-full px-3 py-1 ${((typeFilter || "") === v) ? "bg-[#C5A46D] text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}>
            {label}
          </a>
        ))}
      </div>

      {properties.length === 0 ? (
        <div className="card p-10 text-center text-gray-500">
          <Home className="mx-auto mb-3" size={36} />
          {L("Tiada properti lagi. Tambah properti pertama anda untuk bermula.", "No properties yet. Add your first property to get started.")}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {properties.map((p) => {
            const cover = p.images.find((i) => i.isCover) || p.images[0];
            return (
              <Link key={p.id} href={`/owner/properties/${p.id}`} className="card overflow-hidden transition hover:shadow-md">
                <div className="relative h-40 bg-[#E8F4EC]">
                  {cover ? (
                    <img src={`/api/files/property-images?path=${encodeURIComponent(cover.storagePath)}`} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#87A98C]">{p.propertyType === "HOMESTAY" ? <Home size={32} /> : <KeyRound size={32} />}</div>
                  )}
                  <div className="absolute right-2 top-2"><StatusBadge status={p.status} lang={lang} /></div>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-[#123D32]">{p.propertyName}</h3>
                  <PropertyActions lang={lang} propertyId={p.id} propertyName={p.propertyName} status={p.status} hasBookings={p._count.bookings > 0} />
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500"><MapPin size={12} /> {p.city}, {p.state}</p>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#145C43]">
                      {p.propertyType === "HOMESTAY" ? `${fmtMYR(p.pricePerNight || 0)}/${t("per_night", lang)}` : `${fmtMYR(p.monthlyRent || 0)}/${L("bulan", "month")}`}
                    </span>
                    <span className="text-xs text-gray-400">
                      {p.propertyType === "HOMESTAY" ? `${p._count.bookings} ${L("tempahan", "bookings")}` : `${p.tenancies.length} ${L("penyewa aktif", "active tenants")}`}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-gray-400">{p.images.length} {L("gambar", "photos")}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
