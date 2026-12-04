"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Search, Loader2, Check, RotateCcw } from "lucide-react";
import { MALAYSIAN_STATES } from "@/lib/malaysia";
import "leaflet/dist/leaflet.css";

// Lazy-loaded interactive map (Leaflet + OSM tiles). Marker draggable; search via Nominatim.
export default function LocationPicker({
  lang, initialLat, initialLon, initialAddress, onConfirm,
}: {
  lang: "bm" | "en";
  initialLat?: number | null;
  initialLon?: number | null;
  initialAddress?: string;
  onConfirm: (coords: { lat: number; lon: number; address?: string }) => void;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ name: string; lat: number; lon: number }[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    initialLat && initialLon ? { lat: initialLat, lon: initialLon } : null
  );
  const [confirmed, setConfirmed] = useState(false);
  const [suggestAddr, setSuggestAddr] = useState<string | null>(null);
  const mapObj = useRef<any>(null);
  const markerObj = useRef<any>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function initMap() {
    if (mapObj.current || !mapRef.current) return;
    const Llib = (await import("leaflet")).default;
    const center: [number, number] = coords ? [coords.lat, coords.lon] : [4.2105, 101.9758]; // Malaysia centroid
    mapObj.current = Llib.map(mapRef.current).setView(coords ? center : [4.2105, 101.9758], coords ? 15 : 5);
    Llib.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(mapObj.current);
    if (coords) placeMarker(Llib, coords.lat, coords.lon);
    mapObj.current.on("click", (e: any) => placeMarker(Llib, e.latlng.lat, e.latlng.lng));
  }

  function placeMarker(Llib: any, lat: number, lon: number) {
    const icon = Llib.icon({
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });
    if (markerObj.current) {
      markerObj.current.setLatLng([lat, lon]);
    } else {
      markerObj.current = Llib.marker([lat, lon], { icon, draggable: true }).addTo(mapObj.current);
      markerObj.current.on("dragend", (e: any) => {
        const { lat: la, lng: lo } = e.target.getLatLng();
        setCoords({ lat: la, lon: lo });
        setConfirmed(false);
      });
    }
    setCoords({ lat, lon });
    setConfirmed(false);
    mapObj.current.panTo([lat, lon]);
  }

  async function search() {
    if (query.trim().length < 3) return;
    setLoading(true);
    const res = await fetch(`/api/location?action=search&q=${encodeURIComponent(query)}`);
    const data = await res.json();
    setLoading(false);
    setResults(data.results || []);
  }

  async function selectResult(r: { name: string; lat: number; lon: number }) {
    const Llib = (await import("leaflet")).default;
    placeMarker(Llib, r.lat, r.lon);
    setResults([]);
    setQuery(r.name.split(",").slice(0, 2).join(", "));
  }

  async function confirmLocation() {
    if (!coords) return;
    setLoading(true);
    // reverse geocode suggestion (does NOT overwrite manual address without review)
    const res = await fetch(`/api/location?action=geocode&lat=${coords.lat}&lon=${coords.lon}`);
    const data = await res.json();
    setLoading(false);
    setSuggestAddr(data.address || null);
    setConfirmed(true);
  }

  function reset() {
    const Llib = markerObj.current && window.L;
    if (markerObj.current && mapObj.current) {
      mapObj.current.removeLayer(markerObj.current);
      markerObj.current = null;
    }
    setCoords(null);
    setConfirmed(false);
    setSuggestAddr(null);
  }

  useEffect(() => {
    const t = setTimeout(initMap, 100);
    return () => {
      if (mapObj.current) { mapObj.current.remove(); mapObj.current = null; markerObj.current = null; }
    };
  }, []);

  return (
    <div className="rounded-xl border border-gray-200 p-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())}
            className="input pl-9"
            placeholder={L("Cari alamat atau nama lokasi di Malaysia…", "Search an address or place in Malaysia…")}
          />
        </div>
        <button onClick={search} disabled={loading} className="btn-outline shrink-0">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
        </button>
      </div>

      {results.length > 0 && (
        <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-white">
          {results.map((r, i) => (
            <button key={i} onClick={() => selectResult(r)} className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">
              {r.name}
            </button>
          ))}
        </div>
      )}

      <div ref={mapRef} className="mt-3 h-72 w-full rounded-lg border" style={{ zIndex: 0 }} />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-gray-600">
          {coords ? `${coords.lat.toFixed(5)}, ${coords.lon.toFixed(5)}` : L("Klik pada peta untuk letak penanda", "Click the map to place the marker")}
        </span>
        {coords && !confirmed && (
          <button onClick={confirmLocation} disabled={loading} className="btn-primary !py-1.5 text-xs">
            <Check size={14} /> {L("Sahkan Lokasi", "Confirm Location")}
          </button>
        )}
        {coords && (
          <button onClick={reset} className="btn-outline !py-1.5 text-xs"><RotateCcw size={14} /> {L("Set Semula", "Reset")}</button>
        )}
      </div>

      {confirmed && suggestAddr && (
        <p className="mt-2 rounded-lg bg-[#E8F4EC] p-3 text-xs text-gray-600">
          {L("Alamat dikesan:", "Detected address:")} {suggestAddr} — {L("sila semak alamat manual anda di Bahagian B jika perlu.", "review your manual address in Section B if needed.")}
        </p>
      )}
      {confirmed && coords && onConfirm && (
        <button onClick={() => onConfirm({ lat: coords.lat, lon: coords.lon, address: suggestAddr || undefined })} className="btn-gold mt-2 !py-1.5 text-xs">
          {L("Guna Lokasi Ini untuk Hartanah", "Use This Location for the Property")}
        </button>
      )}
    </div>
  );
}
