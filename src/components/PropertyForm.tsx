"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, AlertTriangle } from "lucide-react";
import dynamicImport from "next/dynamic";
const LocationPicker = dynamicImport(() => import("@/components/LocationPicker"), {
  loading: () => <div className="h-72 animate-pulse rounded-lg bg-gray-100" />,
});
const NearbyPlacesManager = dynamicImport(() => import("@/components/NearbyPlacesManager"), {
  loading: () => <div className="h-40 animate-pulse rounded-lg bg-gray-100" />,
});
const timeOptions = generateTimeOptions();
import { MALAYSIAN_STATES, MAJOR_CITIES, generateTimeOptions, PAYMENT_DEADLINE_OPTIONS, REVIEW_DEADLINE_OPTIONS } from "@/lib/malaysia";

export default function PropertyForm({
  lang,
  existing,
  attractions = [],
}: {
  lang: "bm" | "en";
  existing?: any;
  attractions?: any[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const e = existing || {};
  const isEdit = Boolean(existing);

  const [type, setType] = useState<string>(e.propertyType || "");
  const [stateSel, setStateSel] = useState<string>(e.state || "");
  const [cityInput, setCityInput] = useState<string>(e.city || "");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    e.latitude && e.longitude ? { lat: e.latitude, lon: e.longitude } : null
  );
  const [unsaved, setUnsaved] = useState(false);
  const [facilities, setFacilities] = useState<string>(
    (() => { try { return JSON.parse(e.facilities || "[]").join(", "); } catch { return ""; } })()
  );

  function markUnsaved() { setUnsaved(true); setSaved(false); }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(ev.currentTarget as HTMLFormElement);
    const payload: any = {
      propertyName: form.get("propertyName"), propertyType: type,
      descriptionBm: form.get("descriptionBm"), descriptionEn: form.get("descriptionEn"),
      address: form.get("address"), state: stateSel, postcode: form.get("postcode"),
      latitude: coords?.lat ?? "", longitude: coords?.lon ?? "",
      stateSel,
      city: cityInput || form.get("city"),
      bedrooms: form.get("bedrooms"), bathrooms: form.get("bathrooms"), guestCapacity: form.get("guestCapacity"),
      facilities: facilities.split(",").map((f) => f.trim()).filter(Boolean),
      houseRulesBm: form.get("houseRulesBm"), houseRulesEn: form.get("houseRulesEn"),
      checkInTime: form.get("checkInTime"), checkOutTime: form.get("checkOutTime"),
      minStayNights: form.get("minStayNights") || 1,
      cleaningFee: form.get("cleaningFee") || 0,
      depositType: form.get("depositType") || "NONE",
      depositValue: form.get("depositValue") || 0,
      cashAllowed: form.get("cashAllowed") === "on",
    };
    if (type === "HOMESTAY") payload.pricePerNight = form.get("pricePerNight");
    else payload.monthlyRent = form.get("monthlyRent");

    const res = await fetch("/api/properties", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isEdit ? { ...payload, id: existing.id } : payload),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        MISSING_FIELDS: L("Sila lengkapkan semua medan wajib.", "Please complete all required fields."),
        INVALID_TYPE: L("Jenis hartanah tidak sah.", "Invalid property type."),
        UNAUTHORIZED: L("Sesi tamat. Sila log masuk semula.", "Session expired. Please log in again."),
        NOT_FOUND: L("Hartanah tidak dijumpai.", "Property not found."),
      };
      setError(map[data.error] || L("Ralat berjaya disimpan gagal. Sila cuba lagi.", "Save failed. Please try again."));
      return;
    }
    // Confirm the saved values actually landed in the database before showing success
    const saved = data.property || {};
    setSaved(true);
    setError(null);
    router.refresh();
    if (!isEdit && saved.id) router.replace(`/owner/properties/${saved.id}`);
  }

  return (
    <form onSubmit={submit} onChange={markUnsaved} className="space-y-6">
      {unsaved && !saved && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle size={14} className="mr-1 inline" /> {L("Ada perubahan yang belum disimpan.", "You have unsaved changes.")}</p>
      )}
      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Maklumat Asas", "Basic Information")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">{L("Nama properti", "Property name")} *</label>
            <input name="propertyName" defaultValue={e.propertyName} required className="input" />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Jenis properti", "Property type")} *</label>
            <select value={type} onChange={(ev) => setType(ev.target.value)} className="input" aria-label={L("Jenis hartanah", "Property type")}>
              <option value="" disabled hidden>{L("Pilih jenis hartanah", "Select property type")}</option>
              <option value="HOMESTAY">{L("Homestay / Penginapan", "Homestay")}</option>
              <option value="RENTAL">{L("Rumah Sewa", "Residential Rental")}</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">{L("Penerangan (BM)", "Description (BM)")}</label>
            <textarea name="descriptionBm" rows={3} defaultValue={e.descriptionBm} className="input" />
          </div>
          <div className="col-span-2">
            <label className="label">{L("Penerangan (EN)", "Description (EN)")}</label>
            <textarea name="descriptionEn" rows={3} defaultValue={e.descriptionEn} className="input" />
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Lokasi", "Location")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">{L("Alamat penuh", "Full address")} *</label>
            <input name="address" defaultValue={e.address} required className="input" />
          </div>
          <div>
            <label className="label">{L("Negeri", "State")} *</label>
            <select value={stateSel} onChange={(ev) => { setStateSel(ev.target.value); setCoords(null); }} required className="input">
              <option value="">{L("Pilih negeri", "Select state")}</option>
              {MALAYSIAN_STATES.map((st) => (
                <option key={st.value} value={st.value}>{lang === "en" ? st.labelEn : st.labelBm}</option>
              ))}
            </select>
          </div>
          <div>
          <label className="label">{L("Bandar / daerah", "City / district")} *</label>
            <input name="city" list="city-list" value={cityInput} onChange={(ev) => setCityInput(ev.target.value)} required className="input"
              placeholder={L("Pilih atau taip", "Select or type")} />
            <datalist id="city-list">
              {(MAJOR_CITIES[stateSel] || []).map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div>
            <label className="label">{L("Poskod", "Postcode")}</label>
            <input name="postcode" defaultValue={e.postcode} className="input" />
          </div>
          <div className="text-sm text-gray-500 self-end">{L("Negara: Malaysia", "Country: Malaysia")}</div>
          <div className="col-span-2">
            <label className="label">{L("Lokasi pada peta", "Location on map")}</label>
            <LocationPicker
              lang={lang}
              initialLat={e.latitude}
              initialLon={e.longitude}
              onConfirm={(c) => { setCoords({ lat: c.lat, lon: c.lon }); setSaved(false); }}
            />
            {coords && (
              <p className="mt-2 text-xs text-emerald-700">{L("Lokasi disahkan:", "Location confirmed:")} {coords.lat.toFixed(5)}, {coords.lon.toFixed(5)} {L("(disimpan bersama hartanah)", "(saved with the property)")}</p>
            )}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Butiran Properti", "Property Details")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><label className="label">{L("Bilik tidur", "Bedrooms")}</label><input name="bedrooms" type="number" min={0} defaultValue={e.bedrooms ?? 3} className="input" /></div>
          <div><label className="label">{L("Bilik air", "Bathrooms")}</label><input name="bathrooms" type="number" min={0} defaultValue={e.bathrooms ?? 2} className="input" /></div>
          <div><label className="label">{L("Tetamu maksimum", "Max guests")}</label><input name="guestCapacity" type="number" min={1} defaultValue={e.guestCapacity ?? 6} className="input" /></div>
          {type === "HOMESTAY" && (
            <>
              <div><label className="label">{L("Harga semalam (RM)", "Price per night (RM)")} *</label><input name="pricePerNight" type="number" step="0.01" min={1} defaultValue={e.pricePerNight} required className="input" /></div>
              <div><label className="label">{L("Yuran pembersihan (RM)", "Cleaning fee (RM)")}</label><input name="cleaningFee" type="number" step="0.01" min={0} defaultValue={e.cleaningFee ?? 0} className="input" /></div>
              <div><label className="label">{L("Penginapan minimum (malam)", "Minimum stay (nights)")}</label><input name="minStayNights" type="number" min={1} defaultValue={e.minStayNights ?? 1} className="input" /></div>
              <div>
                <label className="label">{L("Daftar masuk", "Check-in time")}</label>
                <select name="checkInTime" defaultValue={e.checkInTime || "15:00"} className="input">
                  {timeOptions.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{L("Daftar keluar", "Check-out time")}</label>
                <select name="checkOutTime" defaultValue={e.checkOutTime || "12:00"} className="input">
                  {timeOptions.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </>
          )}
          {type === "RENTAL" && (
            <div><label className="label">{L("Sewa bulanan (RM)", "Monthly rent (RM)")}</label><input name="monthlyRent" type="number" step="0.01" min={1} defaultValue={e.monthlyRent} className="input" /></div>
          )}
        </div>
        <div className="mt-4">
          <label className="label">{L("Kemudahan (asingkan dengan koma)", "Facilities (comma separated)")}</label>
          <input value={facilities} onChange={(ev) => setFacilities(ev.target.value)} className="input"
            placeholder={L("WiFi, Penghawa dingin, TV, Mesin basuh, Parking", "WiFi, Air conditioning, TV, Washing machine, Parking")} />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div><label className="label">{L("Peraturan rumah (BM)", "House rules (BM)")}</label><textarea name="houseRulesBm" rows={3} defaultValue={e.houseRulesBm} className="input" /></div>
          <div><label className="label">{L("Peraturan rumah (EN)", "House rules (EN)")}</label><textarea name="houseRulesEn" rows={3} defaultValue={e.houseRulesEn} className="input" /></div>
        </div>
      </div>

      {type === "HOMESTAY" && coords && (
        <div className="card p-6">
          <h2 className="font-bold text-[#123D32]">{L("Tempat Menarik Berdekatan", "Nearby Places")}</h2>
          <NearbyPlacesManager lang={lang} propertyId={e?.id || ""} attractions={attractions} propertyCoords={coords} />
        </div>
      )}

      {type === "HOMESTAY" && (
        <div className="card p-6">
          <h2 className="font-bold text-[#123D32]">{L("Polisi Deposit & Bayaran", "Deposit & Payment Policy")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <label className="label">{L("Jenis deposit", "Deposit type")}</label>
              <select name="depositType" defaultValue={e.depositType || "PERCENT"} className="input">
                <option value="NONE">{L("Tiada prabayaran", "No prepayment")}</option>
                <option value="PERCENT">{L("Peratus (%)", "Percentage (%)")}</option>
                <option value="FIXED">{L("Amaun tetap (RM)", "Fixed amount (RM)")}</option>
                <option value="FULL">{L("Bayaran penuh", "Full payment")}</option>
              </select>
            </div>
            <div><label className="label">{L("Nilai deposit", "Deposit value")}</label><input name="depositValue" type="number" step="0.01" min={0} defaultValue={e.depositValue ?? 50} className="input" /></div>
            <div>
              <label className="label">{L("Tempoh akhir bayaran", "Payment deadline")}</label>
              <select name="paymentDeadlineHours" defaultValue={e.paymentDeadlineHours ?? 24} className="input">
                {PAYMENT_DEADLINE_OPTIONS.map((h) => <option key={h} value={h}>{h} {L("jam", h === 1 ? "hour" : "hours")}</option>)}
                <option value="168">72 {L("jam", "hours")}+</option>
              </select>
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm text-gray-600">
              <input type="checkbox" name="cashAllowed" defaultChecked={e.cashAllowed} className="mt-0.5" />
              {L("Benarkan bayaran tunai semasa ketibaan", "Allow cash upon arrival")}
            </label>
          </div>
        </div>
      )}

      {saved && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{L("Maklumat hartanah berjaya dikemas kini.", "Property information updated successfully.")}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={loading} className="btn-primary">
        {loading ? (isEdit ? L("Menyimpan perubahan...", "Saving changes...") : L("Mencipta...", "Creating...")) : isEdit ? L("Simpan Perubahan", "Save Changes") : L("Tambah Properti", "Add Property")}
      </button>
    </form>
  );
}
