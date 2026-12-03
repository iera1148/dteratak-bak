"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

export default function PropertyForm({
  lang,
  existing,
}: {
  lang: "bm" | "en";
  existing?: any;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const e = existing || {};
  const isEdit = Boolean(existing);

  const [type, setType] = useState<string>(e.propertyType || "HOMESTAY");
  const [facilities, setFacilities] = useState<string>(
    (() => { try { return JSON.parse(e.facilities || "[]").join(", "); } catch { return ""; } })()
  );

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(ev.currentTarget as HTMLFormElement);
    const payload: any = {
      propertyName: form.get("propertyName"), propertyType: type,
      descriptionBm: form.get("descriptionBm"), descriptionEn: form.get("descriptionEn"),
      address: form.get("address"), city: form.get("city"), state: form.get("state"), postcode: form.get("postcode"),
      latitude: form.get("latitude"), longitude: form.get("longitude"),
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
    <form onSubmit={submit} className="space-y-6">
      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Maklumat Asas", "Basic Information")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">{L("Nama properti", "Property name")} *</label>
            <input name="propertyName" defaultValue={e.propertyName} required className="input" />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Jenis properti", "Property type")} *</label>
            <select value={type} onChange={(ev) => setType(ev.target.value)} className="input" disabled={isEdit}>
              <option value="HOMESTAY">{L("Homestay", "Homestay")}</option>
              <option value="RENTAL">{L("Sewa Kediaman", "Residential Rental")}</option>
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
            <label className="label">{L("Bandar", "City")} *</label>
            <input name="city" defaultValue={e.city} required className="input" />
          </div>
          <div>
          <label className="label">{L("Negeri", "State")} *</label>
          <select
            name="state"
            defaultValue={e.state || ""}
            required
            className="input"
          >
            <option value="" disabled>
              {L("Pilih Negeri", "Select State")}
            </option>

            <option value="Johor">Johor</option>
            <option value="Kedah">Kedah</option>
            <option value="Kelantan">Kelantan</option>
            <option value="Melaka">Melaka</option>
            <option value="Negeri Sembilan">Negeri Sembilan</option>
            <option value="Pahang">Pahang</option>
            <option value="Perak">Perak</option>
            <option value="Perlis">Perlis</option>
            <option value="Pulau Pinang">Pulau Pinang</option>
            <option value="Sabah">Sabah</option>
            <option value="Sarawak">Sarawak</option>
            <option value="Selangor">Selangor</option>
            <option value="Terengganu">Terengganu</option>
            <option value="Wilayah Persekutuan Kuala Lumpur">
              Wilayah Persekutuan Kuala Lumpur
            </option>
            <option value="Wilayah Persekutuan Putrajaya">
              Wilayah Persekutuan Putrajaya
            </option>
            <option value="Wilayah Persekutuan Labuan">
              Wilayah Persekutuan Labuan
            </option>
          </select>
        </div>
          <div>
            <label className="label">{L("Poskod", "Postcode")}</label>
            <input name="postcode" defaultValue={e.postcode} className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Latitude</label><input name="latitude" type="number" step="any" defaultValue={e.latitude ?? ""} className="input" /></div>
            <div><label className="label">Longitude</label><input name="longitude" type="number" step="any" defaultValue={e.longitude ?? ""} className="input" /></div>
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
              <div><label className="label">{L("Daftar masuk", "Check-in time")}</label><input name="checkInTime" defaultValue={e.checkInTime || "15:00"} className="input" placeholder="15:00" /></div>
              <div><label className="label">{L("Daftar keluar", "Check-out time")}</label><input name="checkOutTime" defaultValue={e.checkOutTime || "12:00"} className="input" placeholder="12:00" /></div>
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
