import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

// Free providers: Nominatim (geocoding/search), OSRM (routing), Overpass (nearby POIs).
// Server-side proxy with caching headers + timeouts; user-agent per Nominatim policy.
const UA = "DTeratakBak/1.0 (homestay management; contact@dteratabak.invalid)";

async function fetchWithTimeout(url: string, ms = 8000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": UA, "Accept-Language": "en" },
      cache: "no-store",
    });
  } finally {
    clearTimeout(t);
  }
}

// GET ?action=search&q=...            → address search (Nominatim, restricted to MY)
// GET ?action=geocode&lat=&lon=       → reverse geocode
// GET ?action=route&from=lat,lon&to=lat,lon&mode=driving → road distance + duration (OSRM)
// GET ?action=nearby&lat=&lon=&radius=km&category=... → nearby places (Overpass)
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);

  const sp = new URL(req.url).searchParams;
  const action = sp.get("action");

  try {
    if (action === "search") {
      const q = (sp.get("q") || "").trim();
      if (q.length < 3) return NextResponse.json({ results: [] });
      const state = sp.get("state") || "";
      const full = encodeURIComponent(`${q} ${state} Malaysia`.trim());
      const res = await fetchWithTimeout(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=my&q=${full}`);
      const data = await res.json();
      return NextResponse.json({
        results: data.map((r: any) => ({ name: r.display_name, lat: parseFloat(r.lat), lon: parseFloat(r.lon), type: r.type })),
      });
    }

    if (action === "geocode") {
      const lat = parseFloat(sp.get("lat") || "");
      const lon = parseFloat(sp.get("lon") || "");
      if (isNaN(lat) || isNaN(lon)) return jsonError("MISSING_FIELDS");
      const res = await fetchWithTimeout(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=16&countrycodes=my`);
      const data = await res.json();
      return NextResponse.json({ address: data.display_name || null, lat, lon });
    }

    if (action === "route") {
      const from = (sp.get("from") || "").split(",").map(Number);
      const to = (sp.get("to") || "").split(",").map(Number);
      const mode = sp.get("mode") || "driving";
      if (from.length !== 2 || to.length !== 2 || from.some(isNaN) || to.some(isNaN)) return jsonError("MISSING_FIELDS");
      if (mode !== "driving" && mode !== "walking") return jsonError("INVALID_MODE");
      const profile = mode === "walking" ? "foot" : "driving";
      const res = await fetchWithTimeout(`https://router.project-osrm.org/route/v1/${profile}/${from[1]},${from[0]};${to[1]},${to[0]}?overview=false`, 10000);
      const data = await res.json();
      if (data.code !== "Ok" || !data.routes?.[0]) {
        return NextResponse.json({ available: false });
      }
      return NextResponse.json({
        available: true,
        distanceKm: Math.round((data.routes[0].distance / 1000) * 100) / 100,
        durationMinutes: Math.round(data.routes[0].duration / 60),
        mode,
        calculatedAt: new Date().toISOString(),
      });
    }

    if (action === "nearby") {
      const lat = parseFloat(sp.get("lat") || "");
      const lon = parseFloat(sp.get("lon") || "");
      const radiusKm = Math.min(50, Math.max(1, parseFloat(sp.get("radius") || "10")));
      if (isNaN(lat) || isNaN(lon)) return jsonError("MISSING_FIELDS");
      const R = radiusKm * 1000; // metres

      // Overpass query: common amenity/tourism nodes around the point
      const query = `[out:json][timeout:15];(
        node["tourism"~"attraction|hotel|museum|zoo|viewpoint"](around:${R},${lat},${lon});
        node["amenity"~"restaurant|cafe|fast_food|supermarket|convenience|fuel|hospital|clinic|pharmacy|place_of_worship|bus_station|marketplace|university|college"](around:${R},${lat},${lon});
        node["leisure"~"park|water_park|sports_centre|beach_resort"](around:${R},${lat},${lon});
        node["shop"~"mall|supermarket|convenience"](around:${R},${lat},${lon});
        node["aeroway"="aerodrome"](around:${R},${lat},${lon});
        node["natural"="beach"](around:${R},${lat},${lon});
      );out body 40;`;
      // Mirror-first (overpass-api.de often rate-limits or hangs from some networks)
      let data: any = null;
      for (const host of ["https://overpass.private.coffee/api/interpreter", "https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
        try {
          const res = await fetchWithTimeout(`${host}?data=${encodeURIComponent(query)}`, 12000);
          if (res.ok) { data = await res.json(); break; }
        } catch { /* try next mirror */ }
      }
      if (!data) {
        return NextResponse.json({ error: "PROVIDER_UNAVAILABLE", provider: "nearby" }, { status: 502 });
      }
      const catMap: Record<string, string> = {
        restaurant: "RESTAURANT", cafe: "RESTAURANT", fast_food: "RESTAURANT",
        supermarket: "SHOPPING", convenience: "SHOPPING", mall: "SHOPPING", marketplace: "SHOPPING",
        fuel: "PETROL", hospital: "HOSPITAL", clinic: "HOSPITAL", pharmacy: "HOSPITAL",
        place_of_worship: "MOSQUE", bus_station: "TRANSPORT", aerodrome: "TRANSPORT",
        university: "UNIVERSITY", college: "UNIVERSITY",
        park: "RECREATION", water_park: "RECREATION", sports_centre: "RECREATION", beach: "RECREATION", beach_resort: "RECREATION",
        attraction: "TOURIST", hotel: "TOURIST", museum: "TOURIST", zoo: "TOURIST", viewpoint: "TOURIST",
      };
      const places = (data.elements || []).map((e: any) => ({
        name: e.tags?.name || null,
        category: catMap[e.tags?.amenity || e.tags?.shop || e.tags?.tourism || e.tags?.leisure || e.tags?.aeroway || e.tags?.natural] || "OTHER",
        lat: e.lat, lon: e.lon,
        address: [e.tags?.["addr:street"], e.tags?.["addr:city"]].filter(Boolean).join(", ") || null,
        osmId: `${e.type}/${e.id}`,
      })).filter((p: any) => p.name);
      // dedup by name+category
      const seen = new Set();
      const deduped = places.filter((p: any) => {
        const k = `${p.name}|${p.category}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }).slice(0, 30);
      return NextResponse.json({ places: deduped, radiusKm });
    }

    return jsonError("INVALID_ACTION");
  } catch (e: any) {
    const aborted = e?.name === "AbortError";
    return NextResponse.json(
      { error: aborted ? "PROVIDER_TIMEOUT" : "PROVIDER_UNAVAILABLE", provider: action },
      { status: 502 }
    );
  }
}
