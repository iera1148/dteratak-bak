"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Loader2, Search, Trash2, Eye, EyeOff, Star, RefreshCw, Pencil, Plus, Check } from "lucide-react";
import { SEARCH_RADIUS_OPTIONS, TRAVEL_DURATION_OPTIONS, formatDurationLabel } from "@/lib/malaysia";

type Place = {
  id: string; attractionName: string; category: string; address: string | null; description: string | null;
  latitude: number | null; longitude: number | null; distanceKm: number | null; distanceMethod: string | null;
  travelMinutes: number | null; travelMode: string | null; travelSource: string | null; travelNotes: string | null;
  featured: boolean; isPublished: boolean; displayOrder: number;
};

const CATEGORIES: [string, string, string][] = [
  ["TOURIST", "Tarikan Pelancong", "Tourist Attraction"],
  ["BEACH", "Pantai", "Beach"],
  ["RESTAURANT", "Restoran", "Restaurant"],
  ["CAFE", "Kafe", "Cafe"],
  ["SHOPPING", "Pusat Beli-belah", "Shopping Mall"],
  ["SUPERMARKET", "Pasar Raya", "Supermarket"],
  ["CONVENIENCE", "Kedai Serbaneka", "Convenience Store"],
  ["HOSPITAL", "Hospital", "Hospital"],
  ["CLINIC", "Klinik", "Clinic"],
  ["PHARMACY", "Farmasi", "Pharmacy"],
  ["MOSQUE", "Masjid", "Mosque"],
  ["SURAU", "Surau", "Surau"],
  ["PETROL", "Stesen Minyak", "Petrol Station"],
  ["AIRPORT", "Lapangan Terbang", "Airport"],
  ["TRANSPORT", "Pengangkutan Awam", "Public Transport"],
  ["UNIVERSITY", "Universiti", "University"],
  ["RECREATION", "Taman Rekreasi", "Recreational Park"],
  ["EVENT", "Lokasi Acara", "Event Venue"],
  ["OTHER", "Lain-lain", "Other"],
];

export default function NearbyPlacesManager({
  lang, propertyId, attractions, propertyCoords,
}: {
  lang: "bm" | "en";
  propertyId: string;
  attractions: Place[];
  propertyCoords: { lat: number; lon: number } | null;
}) {
  const router = useRouter();
  const [radius, setRadius] = useState(10);
  const [discovering, setDiscovering] = useState(false);
  const [suggestions, setSuggestions] = useState<{ name: string; category: string; lat: number; lon: number }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { mode: "add" } | { mode: "edit"; place: Place }>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const catLabel = (v: string) => {
    const c = CATEGORIES.find((x) => x[0] === v);
    return c ? (lang === "en" ? c[2] : c[1]) : v;
  };

  async function runDiscover() {
    if (!propertyCoords) return;
    setDiscovering(true);
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/location?action=nearby&lat=${propertyCoords.lat}&lon=${propertyCoords.lon}&radius=${radius}`);
    const data = await res.json();
    setDiscovering(false);
    if (!res.ok) {
      setError(L("Perkhidmatan tempat tidak tersedia seketika. Guna Tambah Manual.", "Places service temporarily unavailable. Use Add Manually."));
      return;
    }
    setSuggestions(data.places || []);
    setMessage(L(`${(data.places || []).length} tempat dijumpai.`, `${(data.places || []).length} places found.`));
  }

  async function savePlace(payload: Record<string, unknown>, id?: string) {
    setBusy(id || "new");
    setError(null);
    const res = id
      ? await fetch("/api/properties/attractions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId, id, ...payload }) })
      : await fetch("/api/properties/attractions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId, ...payload }) });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(data.error === "INVALID_CATEGORY" ? L("Kategori tidak sah.", "Invalid category.") : L("Simpan gagal. Sila cuba lagi.", "Save failed. Please try again."));
      return false;
    }
    setMessage(id ? L("Tempat berhampiran berjaya dikemas kini.", "Nearby place updated successfully.") : L("Tempat berhampiran berjaya ditambah.", "Nearby place added successfully."));
    setModal(null);
    router.refresh();
    return true;
  }

  async function del(id: string) {
    if (!confirm(L("Buang tempat ini?", "Remove this place?"))) return;
    setBusy(id);
    await fetch(`/api/properties/attractions?id=${id}`, { method: "DELETE" });
    setBusy(null);
    router.refresh();
  }

  async function recalc(p: Place) {
    if (!propertyCoords || !p.latitude || !p.longitude) {
      setError(L("Kedudukan hartanah atau tempat tiada koordinat.", "Property or place has no coordinates."));
      return;
    }
    setBusy(p.id);
    const mode = p.travelMode === "WALKING" ? "walking" : "driving";
    const res = await fetch(`/api/location?action=route&from=${propertyCoords.lat},${propertyCoords.lon}&to=${p.latitude},${p.longitude}&mode=${mode}`);
    const data = await res.json();
    setBusy(null);
    if (res.ok && data.available) {
      await savePlace({ distanceKm: data.distanceKm, distanceMethod: "ROUTE", travelMinutes: data.durationMinutes, travelSource: "PROVIDER", calculatedAt: true }, p.id);
    } else {
      setError(L("Laluan tidak dijumpai. Masukkan anggaran manual.", "No route found. Enter a manual estimate."));
    }
  }

  function fmtKm(km: number | null, method: string | null): string {
    if (km === null) return "—";
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(1)} km${method === "STRAIGHT_LINE" ? ` (${L("garis lurus", "straight-line")})` : method === "MANUAL" ? ` (${L("anggaran", "estimate")})` : ""}`;
  }

  const sorted = [...attractions].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
        <div>
          <label className="label">{L("Radius carian", "Search radius")}</label>
          <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="input">
            {SEARCH_RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{L(`Dalam ${r} km`, `Within ${r} km`)}</option>)}
          </select>
        </div>
        {propertyCoords ? (
          <button onClick={runDiscover} disabled={discovering} className="btn-primary">
            {discovering ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            {L("Cari Automatik", "Auto-Discover")}
          </button>
        ) : (
          <p className="text-sm text-amber-700">{L("Sahkan lokasi hartanah dahulu untuk carian automatik.", "Confirm the property location first for auto-discovery.")}</p>
        )}
        <button onClick={() => setModal({ mode: "add" })} className="btn-gold"><Plus size={15} /> {L("Tambah Tempat Berhampiran", "Add Nearby Place")}</button>
      </div>

      {message && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {suggestions.length > 0 && (
        <div className="rounded-xl border border-[#C5A46D]/50 bg-[#FAF8F2] p-4">
          <p className="mb-2 text-sm font-bold text-[#123D32]">{L("Cadangan OpenStreetMap — klik untuk simpan", "OpenStreetMap suggestions — click to save")}</p>
          <div className="grid max-h-60 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {suggestions.map((p, i) => (
              <button key={i} onClick={() => savePlace({ attractionName: p.name, category: p.category, latitude: p.lat, longitude: p.lon, travelMode: "DRIVING", travelSource: "OWNER" })}
                disabled={busy === p.name}
                className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm hover:border-[#145C43]">
                <span className="truncate">{p.name} <span className="text-xs text-gray-400">{catLabel(p.category)}</span></span>
                {busy === p.name ? <Loader2 size={14} className="animate-spin" /> : <span className="text-[#145C43]">+</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {modal && (
        <AddEditModal
          lang={lang}
          initial={modal.mode === "edit" ? modal.place : null}
          hasCoords={Boolean(propertyCoords)}
          propertyCoords={propertyCoords}
          onCancel={() => setModal(null)}
          onSave={savePlace}
          busy={busy === (modal.mode === "edit" ? modal.place.id : "new")}
        />
      )}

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
                  {catLabel(p.category)}
                  {p.distanceKm !== null && <> · {fmtKm(p.distanceKm, p.distanceMethod)}</>}
                  {p.travelMinutes !== null && <> · {L("±", "≈")} {formatDurationLabel(p.travelMinutes, lang)} {p.travelMode === "WALKING" ? L("berjalan kaki", "on foot") : L("dengan kereta", "by car")}{p.travelSource === "OWNER" ? ` (${L("anggaran pemilik", "owner estimate")})` : ""}</>}
                </p>
                {p.travelNotes && <p className="mt-1 text-xs text-gray-500">{p.travelNotes}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button title={L("Edit", "Edit")} onClick={() => setModal({ mode: "edit", place: p })} className="btn-outline !py-1 !px-2 text-xs"><Pencil size={13} /></button>
                <button title={L("Kira laluan", "Calculate route")} disabled={!p.latitude || busy === p.id} onClick={() => recalc(p)} className="btn-outline !py-1 !px-2 text-xs"><RefreshCw size={13} /></button>
                <button title={p.featured ? L("Nyahtanda", "Unfeature") : L("Tanda pilihan", "Feature")} onClick={() => savePlace({ featured: !p.featured }, p.id)} disabled={busy === p.id} className="btn-outline !py-1 !px-2 text-xs"><Star size={13} className={p.featured ? "fill-[#C5A46D] text-[#C5A46D]" : ""} /></button>
                <button title={p.isPublished ? L("Sembunyi", "Hide") : L("Terbitkan", "Publish")} onClick={() => savePlace({ isPublished: !p.isPublished }, p.id)} disabled={busy === p.id} className="btn-outline !py-1 !px-2 text-xs">
                  {p.isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button title={L("Buang", "Remove")} onClick={() => del(p.id)} disabled={busy === p.id} className="btn-danger !py-1 !px-2"><Trash2 size={13} /></button>
              </div>
            </div>
          </div>
        ))}
        {attractions.length === 0 && (
          <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-400">
            {L("Tiada tempat berdekatan. Guna cari automatik atau tambah manual.", "No nearby places yet. Use auto-discovery or add manually.")}
          </p>
        )}
      </div>
    </div>
  );
}

function AddEditModal({
  lang, initial, hasCoords, propertyCoords, onCancel, onSave, busy,
}: {
  lang: "bm" | "en";
  initial: Place | null;
  hasCoords: boolean;
  propertyCoords: { lat: number; lon: number } | null;
  onCancel: () => void;
  onSave: (payload: Record<string, unknown>, id?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [name, setName] = useState(initial?.attractionName || "");
  const [category, setCategory] = useState(initial?.category || "TOURIST");
  const [address, setAddress] = useState(initial?.address || "");
  const [distance, setDistance] = useState(initial?.distanceKm?.toString() || "");
  const [travel, setTravel] = useState(initial?.travelMinutes?.toString() || "");
  const [mode, setMode] = useState(initial?.travelMode || "DRIVING");
  const [notes, setNotes] = useState(initial?.travelNotes || "");
  const [desc, setDesc] = useState(initial?.description || "");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<{ name: string; lat: number; lon: number }[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    initial?.latitude && initial?.longitude ? { lat: initial.latitude, lon: initial.longitude } : null
  );
  const [routeMsg, setRouteMsg] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function searchPlace() {
    if (name.trim().length < 3) return;
    setSearching(true);
    const res = await fetch(`/api/location?action=search&q=${encodeURIComponent(name)}`);
    const data = await res.json();
    setSearching(false);
    setResults(data.results || []);
  }

  function selectResult(r: { name: string; lat: number; lon: number }) {
    setCoords({ lat: r.lat, lon: r.lon });
    setAddress(r.name.split(",").slice(0, 3).join(", "));
    setResults([]);
    setRouteMsg(null);
    // auto-calculate route from property
    if (propertyCoords) {
      (async () => {
        setSearching(true);
        const res = await fetch(`/api/location?action=route&from=${propertyCoords.lat},${propertyCoords.lon}&to=${r.lat},${r.lon}&mode=${mode === "WALKING" ? "walking" : "driving"}`);
        const data = await res.json();
        setSearching(false);
        if (res.ok && data.available) {
          setDistance(String(data.distanceKm));
          setTravel(String(data.durationMinutes));
          setRouteMsg(L(`Laluan dikira: ${data.distanceKm} km, ±${data.durationMinutes} minit.`, `Route calculated: ${data.distanceKm} km, ≈${data.durationMinutes} min.`));
        } else {
          setRouteMsg(L("Laluan tidak dijumpai — masukkan anggaran manual.", "No route found — enter a manual estimate."));
        }
      })();
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      attractionName: name, category, address: address || null, description: desc || null,
      latitude: coords?.lat ?? null, longitude: coords?.lon ?? null,
      distanceKm: distance || null, distanceMethod: coords ? "ROUTE" : "MANUAL",
      travelMinutes: travel || null, travelMode: mode,
      travelSource: routeMsg ? "PROVIDER" : "OWNER", travelNotes: notes || null,
    }, initial?.id);
  }

  // Portal to document.body — this modal is rendered inside the property <form>;
  // nested <form> tags are invalid HTML and caused the modal to vanish on submit.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); return () => setMounted(false); }, []);
  if (!mounted) return null;

  function requestCancel() {
    const hasData = name.trim() || address.trim() || distance || travel || notes || desc;
    if (!initial && hasData && !confirm(lang === "en" ? "Discard unsaved nearby place information?" : "Buang maklumat tempat yang belum disimpan?")) return;
    onCancel();
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" >
      <form onSubmit={submit} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-[#123D32]">{initial ? L("Edit Tempat Berhampiran", "Edit Nearby Place") : L("Tambah Tempat Berhampiran", "Add Nearby Place")}</h3>

        <div className="mt-4 space-y-3">
          <div>
            <label className="label">{L("Nama tempat", "Place name")} *</label>
            <div className="flex gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} required className="input" />
              <button type="button" onClick={searchPlace} disabled={searching || name.trim().length < 3} className="btn-outline shrink-0 !py-2">
                {searching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              </button>
            </div>
            {results.length > 0 && (
              <div className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-gray-200">
                {results.map((r, i) => (
                  <button type="button" key={i} onClick={() => selectResult(r)} className="block w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50">{r.name}</button>
                ))}
              </div>
            )}
            {routeMsg && <p className="mt-1 rounded bg-[#E8F4EC] p-2 text-xs text-emerald-700"><Check size={12} className="mr-1 inline" />{routeMsg}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{L("Kategori", "Category")} *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input" required>
                {CATEGORIES.map(([v, bm, en]) => <option key={v} value={v}>{lang === "en" ? en : bm}</option>)}
              </select>
            </div>
            <div>
              <label className="label">{L("Jarak (km)", "Distance (km)")}
                {coords && routeMsg && <span className="ml-1 text-xs text-emerald-600">({L("dikira", "calculated")})</span>}
                {!coords && <span className="ml-1 text-xs text-gray-400">({L("anggaran", "estimate")})</span>}
              </label>
              <input value={distance} onChange={(e) => setDistance(e.target.value)} type="number" step="0.1" min="0" className="input" />
            </div>
            <div>
              <label className="label">{L("Anggaran masa perjalanan", "Estimated travel time")}</label>
              <select value={travel} onChange={(e) => setTravel(e.target.value)} className="input">
                <option value="">{L("Pilih / kustom", "Select / custom")}</option>
                {TRAVEL_DURATION_OPTIONS.map((m) => <option key={m} value={m}>{formatDurationLabel(m, lang)}</option>)}
                {travel && !TRAVEL_DURATION_OPTIONS.includes(Number(travel)) && <option value={travel}>{travel} {L("minit", "minutes")}</option>}
              </select>
            </div>
            <div>
              <label className="label">{L("Mod perjalanan", "Travel mode")}</label>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="input">
                <option value="DRIVING">{L("Dengan kereta", "Driving")}</option>
                <option value="WALKING">{L("Berjalan kaki", "Walking")}</option>
                <option value="MOTORCYCLE">{L("Motosikal (anggaran)", "Motorcycle (estimate)")}</option>
                <option value="TRANSIT">{L("Pengangkutan awam (anggaran)", "Public transport (estimate)")}</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="label">{L("Alamat / lokasi", "Address / location")}</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">{L("Nota perjalanan (pilihan)", "Travel notes (optional)")}</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder={L("cth. laluan tol, waktu sesak", "e.g. toll route, rush hour")} />
            </div>
            <div className="col-span-2">
              <label className="label">{L("Penerangan (pilihan)", "Description (optional)")}</label>
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} className="input" />
            </div>
          </div>

          <p className="text-xs text-gray-400">
            {L("Lat/long tidak diperlukan untuk tempat manual. Anggaran manual dilabel dengan jelas.", "Lat/long not required for manual places. Manual estimates are clearly labelled.")}
          </p>
        </div>

        <div className="mt-5 flex gap-2">
          <button disabled={busy} className="btn-primary">{busy ? (initial ? L("Menyimpan...", "Saving...") : L("Menyimpan tempat...", "Saving place...")) : (initial ? L("Simpan Perubahan", "Save Changes") : L("Simpan Tempat", "Save Place"))}</button>
          <button type="button" onClick={requestCancel} className="btn-outline">{L("Batal", "Cancel")}</button>
        </div>
      </form>
    </div>,
    document.body
  );
}
