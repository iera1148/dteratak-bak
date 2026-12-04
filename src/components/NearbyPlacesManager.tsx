"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, MapPin, Trash2, Eye, EyeOff, Star, Clock, RefreshCw } from "lucide-react";
import { SEARCH_RADIUS_OPTIONS, TRAVEL_DURATION_OPTIONS, formatDurationLabel } from "@/lib/malaysia";
import { fmtMYR } from "@/lib/i18n";

type Place = {
  id: string; attractionName: string; category: string; address: string | null; description: string | null;
  latitude: number | null; longitude: number | null; distanceKm: number | null; distanceMethod: string | null;
  travelMinutes: number | null; travelMode: string | null; travelSource: string | null; travelNotes: string | null;
  featured: boolean; isPublished: boolean; displayOrder: number;
};

export default function NearbyPlacesManager({
  lang, propertyId, attractions, hasCoords,
}: {
  lang: "bm" | "en";
  propertyId: string;
  attractions: Place[];
  hasCoords: boolean;
}) {
  const router = useRouter();
  const [radius, setRadius] = useState(10);
  const [discovering, setDiscovering] = useState(false);
  const [suggestions, setSuggestions] = useState<{ name: string; category: string; lat: number; lon: number }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const CATEGORIES: [string, string][] = [
    ["TOURIST", L("Tempat pelancongan", "Tourist attraction")],
    ["RECREATION", L("Rekreasi / Pantai", "Recreation / Beach")],
    ["RESTAURANT", L("Restoran / Kafe", "Restaurant / Cafe")],
    ["SHOPPING", L("Membeli-belah", "Shopping")],
    ["PETROL", L("Pam minyak", "Petrol station")],
    ["HOSPITAL", L("Hospital / Klinik", "Hospital / Clinic")],
    ["MOSQUE", L("Masjid / Surau", "Mosque / Surau")],
    ["TRANSPORT", L("Pengangkutan", "Transport")],
    ["UNIVERSITY", L("Universiti", "University")],
    ["OTHER", L("Lain-lain", "Other")],
  ];

  async function runDiscover(lat: number, lon: number) {
    setDiscovering(true);
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/location?action=nearby&lat=${lat}&lon=${lon}&radius=${radius}`);
    const data = await res.json();
    setDiscovering(false);
    if (!res.ok) {
      setError(data.error === "PROVIDER_TIMEOUT" ? L("Perkhidmatan tamat masa. Cuba radius lebih kecil.", "Service timed out. Try a smaller radius.") : L("Perkhidmatan tempat tidak tersedia. Tambah manual.", "Places service unavailable. Add manually."));
      return;
    }
    setSuggestions(data.places || []);
    setMessage(L(`${(data.places || []).length} tempat dijumpai — pilih yang berkaitan.`, `${(data.places || []).length} places found — select relevant ones.`));
  }

  async function addPlace(p: { name: string; category: string; lat: number; lon: number }) {
    setBusy(p.name);
    const res = await fetch("/api/properties/attractions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId, attractionName: p.name, category: p.category,
        latitude: p.lat, longitude: p.lon,
        travelMode: "DRIVING", travelSource: "OWNER", travelMinutes: null,
      }),
    });
    setBusy(null);
    if (res.ok) {
      setSuggestions((s) => s.filter((x) => x.name !== p.name));
      router.refresh();
    }
  }

  async function patch(id: string, action: string, extra: Record<string, unknown> = {}) {
    setBusy(id);
    await fetch("/api/properties/attractions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId, id, action, ...extra }),
    });
    setBusy(null);
    router.refresh();
  }

  async function del(id: string) {
    setBusy(id);
    await fetch(`/api/properties/attractions?id=${id}`, { method: "DELETE" });
    setBusy(null);
    router.refresh();
  }

  async function recalcRoute(p: Place) {
    if (!p.latitude || !p.longitude) return;
    setBusy(p.id);
    const propCoords = (window as any).__propertyCoords;
    if (!propCoords) { setBusy(null); setError(L("Sahkan lokasi hartanah dahulu.", "Confirm the property location first.")); return; }
    const res = await fetch(`/api/location?action=route&from=${propCoords.lat},${propCoords.lon}&to=${p.latitude},${p.longitude}&mode=${p.travelMode === "WALKING" ? "walking" : "driving"}`);
    const data = await res.json();
    setBusy(null);
    if (res.ok && data.available) {
      await fetch("/api/properties/attractions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, id: p.id, action: "UPDATE_DISTS", distanceKm: data.distanceKm }),
      });
      // store via generic PATCH (distance update through PATCH body keys)
      await fetch("/api/properties/attractions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, id: p.id, distanceKm: data.distanceKm, travelMinutes: data.durationMinutes }),
      });
      setError(null);
      setMessage(L(`Jarak dikira: ${data.distanceKm} km, ${data.durationMinutes} minit.`, `Route calculated: ${data.distanceKm} km, ${data.durationMinutes} min.`));
      router.refresh();
    } else {
      setError(L("Laluan tidak dijumpai oleh perkhidmatan. Boleh masukkan anggaran manual.", "No route found. You may enter a manual estimate."));
    }
  }

  function fmtKm(km: number | null, method: string | null): string {
    if (km === null) return "—";
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(1)} km${method === "STRAIGHT_LINE" ? ` (${L("garis lurus", "straight-line")})` : method === "MANUAL" ? ` (${L("anggaran pemilik", "owner estimate")})` : ""}`;
  }

  const sorted = [...attractions].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-4">
      {/* discover */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
        <div>
          <label className="label">{L("Radius carian", "Search radius")}</label>
          <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="input">
            {SEARCH_RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{L(`Dalam ${r} km`, `Within ${r} km`)}</option>)}
          </select>
        </div>
        {hasCoords ? (
          <button onClick={() => runDiscover((window as any).__propertyCoords.lat, (window as any).__propertyCoords.lon)} disabled={discovering} className="btn-primary">
            {discovering ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            {L("Cari Tempat Berdekatan", "Discover Nearby Places")}
          </button>
        ) : (
          <p className="text-sm text-amber-700">{L("Sahkan lokasi hartanah di Bahagian B dahulu.", "Confirm the property location in Section B first.")}</p>
        )}
        <button onClick={() => setShowAdd(!showAdd)} className="btn-outline">{L("+ Tambah Manual", "+ Add Manually")}</button>
      </div>

      {message && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {/* suggestions */}
      {suggestions.length > 0 && (
        <div className="rounded-xl border border-[#C5A46D]/50 bg-[#FAF8F2] p-4">
          <p className="mb-2 text-sm font-bold text-[#123D32]">{L("Cadangan daripada OpenStreetMap — pilih untuk terbitkan", "Suggestions from OpenStreetMap — select to publish")}</p>
          <div className="grid max-h-60 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {suggestions.map((p, i) => (
              <button key={i} onClick={() => addPlace(p)} disabled={busy === p.name}
                className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm hover:border-[#145C43]">
                <span className="truncate">{p.name} <span className="text-xs text-gray-400">{p.category}</span></span>
                {busy === p.name ? <Loader2 size={14} className="animate-spin" /> : <span className="text-[#145C43]">+</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* manual add */}
      {showAdd && (
        <form onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget as HTMLFormElement);
          await addPlace({ name: String(f.get("name")), category: String(f.get("category")), lat: parseFloat(String(f.get("lat"))) || 0, lon: parseFloat(String(f.get("lon"))) || 0 });
          setShowAdd(false);
        }} className="grid grid-cols-2 gap-3 rounded-lg border border-gray-200 p-4 text-sm">
          <div className="col-span-2"><label className="label">{L("Nama tempat", "Place name")}</label><input name="name" required className="input" /></div>
          <div><label className="label">{L("Kategori", "Category")}</label><select name="category" className="input">{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="label">{L("Anggaran jarak (km, pilihan)", "Estimated distance (km, optional)")}</label><input name="distanceKm" type="number" step="0.1" className="input" /></div>
          <div><label className="label">Latitude</label><input name="lat" type="number" step="any" className="input" /></div>
          <div><label className="label">Longitude</label><input name="lon" type="number" step="any" className="input" /></div>
          <button className="btn-primary col-span-2">{L("Simpan", "Save")}</button>
        </form>
      )}

      {/* saved places */}
      <div className="space-y-2">
        {sorted.map((p) => (
          <div key={p.id} className={`rounded-xl border p-4 ${p.isPublished ? "border-gray-200 bg-white" : "border-dashed border-gray-300 bg-gray-50 opacity-75"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-semibold text-[#123D32]">
                  {p.featured && <Star size={14} className="fill-[#C5A46D] text-[#C5A46D]" />}
                  {p.attractionName}
                </p>
                <p className="text-xs text-gray-500">
                  {CATEGORIES.find(([v]) => v === p.category)?.[1] || p.category}
                  {p.distanceKm !== null && <> · {fmtKm(p.distanceKm, p.distanceMethod)}</>}
                  {p.travelMinutes !== null && <> · {L("±", "≈")} {formatDurationLabel(p.travelMinutes, lang)} {p.travelMode === "WALKING" ? L("berjalan kaki", "on foot") : L("dengan kereta", "by car")}{p.travelSource === "OWNER" ? ` (${L("anggaran pemilik", "owner estimate")})` : ""}</>}
                </p>
                {p.travelNotes && <p className="mt-1 text-xs text-gray-500">{p.travelNotes}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <select
                  defaultValue={p.travelMinutes?.toString() || ""}
                  onChange={(e) => patch(p.id, "SET_TRAVEL", { travelMinutes: e.target.value })}
                  disabled={busy === p.id}
                  className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                  title={L("Anggaran masa perjalanan", "Estimated travel time")}
                >
                  <option value="">{L("Masa perjalanan…", "Travel time…")}</option>
                  {TRAVEL_DURATION_OPTIONS.map((m) => <option key={m} value={m}>{formatDurationLabel(m, lang)}</option>)}
                </select>
                <button title={L("Kira laluan", "Calculate route")} disabled={busy === p.id || !p.latitude} onClick={() => recalcRoute(p)} className="btn-outline !py-1 !px-2 text-xs"><RefreshCw size={13} /></button>
                <button title={p.featured ? L("Nyahtanda", "Unfeature") : L("Tanda pilihan", "Feature")} disabled={busy === p.id} onClick={() => patch(p.id, "FEATURE", { featured: !p.featured })} className="btn-outline !py-1 !px-2 text-xs"><Star size={13} className={p.featured ? "fill-[#C5A46D] text-[#C5A46D]" : ""} /></button>
                <button title={p.isPublished ? L("Sembunyi", "Hide") : L("Terbitkan", "Publish")} disabled={busy === p.id} onClick={() => patch(p.id, "PUBLISH", { isPublished: !p.isPublished })} className="btn-outline !py-1 !px-2 text-xs">
                  {p.isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button title={L("Buang", "Remove")} disabled={busy === p.id} onClick={() => del(p.id)} className="btn-danger !py-1 !px-2"><Trash2 size={13} /></button>
              </div>
            </div>
          </div>
        ))}
        {attractions.length === 0 && (
          <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-400">
            {L("Tiada tempat berdekatan ditambah lagi. Guna cari automatik atau tambah manual.", "No nearby places yet. Use auto-discovery or add manually.")}
          </p>
        )}
      </div>
    </div>
  );
}
