"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

export default function BusinessProfileForm({
  lang, profile, ownerDefaults,
}: {
  lang: "bm" | "en";
  profile: {
    displayName: string; businessName: string; phone: string; whatsapp: string; email: string;
    businessAddress: string; mapsUrl: string; operatingHours: string; facebookUrl: string;
    instagramUrl: string; tiktokUrl: string; profilePhotoPath: string | null; shortDescription: string;
    showPhone: boolean; showWhatsapp: boolean; showEmail: boolean; showAddress: boolean; showMaps: boolean;
    showHours: boolean; showSocial: boolean; isPlatformContact?: boolean;
  } | null;
  ownerDefaults: { fullName: string; email: string; phone: string };
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState(profile?.profilePhotoPath || null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [isPlatform, setIsPlatform] = useState(Boolean(profile?.isPlatformContact));
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const p = profile;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const payload: Record<string, unknown> = {};
    for (const f of ["displayName", "businessName", "phone", "whatsapp", "email", "businessAddress", "mapsUrl", "operatingHours", "facebookUrl", "instagramUrl", "tiktokUrl", "shortDescription"]) payload[f] = form.get(f) || "";
    for (const f of ["showPhone", "showWhatsapp", "showEmail", "showAddress", "showMaps", "showHours", "showSocial"]) payload[f] = form.get(f) === "on";
    payload.isPlatformContact = form.get("isPlatformContact") === "on";
    const res = await fetch("/api/business-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) { setSaved(true); router.refresh(); } else setError(L("Ralat berlaku.", "An error occurred."));
  }

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/business-profile", { method: "PUT", body: form });
    const data = await res.json();
    setPhotoBusy(false);
    if (res.ok) { setPhoto(data.path); router.refresh(); }
    else setError(data.error === "FILE_TOO_LARGE" ? L("Fail melebihi 5MB.", "File exceeds 5MB.") : L("Fail tidak sah.", "Invalid file."));
  }

  const visibility = (name: string, label: string, def: boolean) => (
    <label className="flex items-center gap-2 text-sm text-gray-600">
      <input type="checkbox" name={name} defaultChecked={def} className="mt-0.5" />
      {label}
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="card p-6">
        <h3 className="font-bold text-[#123D32]">{L("Profil Perniagaan", "Business Profile")}</h3>
        <div className="mt-4 flex items-start gap-6">
          <div className="text-center">
            {photo ? (
              <img src={`/api/files/business-profile?path=${encodeURIComponent(photo)}`} alt="profile" className="h-24 w-24 rounded-full border object-cover" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#E8F4EC] text-2xl font-bold text-[#145C43]">{(p?.displayName || ownerDefaults.fullName || "?").charAt(0)}</div>
            )}
            <label className="btn-outline mt-2 !py-1 !px-2 text-xs cursor-pointer">
              <Upload size={13} /> {photoBusy ? "..." : L("Foto", "Photo")}
              <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={uploadPhoto} disabled={photoBusy} />
            </label>
          </div>
          <div className="flex-1 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="label">{L("Nama paparan awam", "Public display name")}</label><input name="displayName" defaultValue={p?.displayName || ownerDefaults.fullName} className="input" /></div>
            <div><label className="label">{L("Nama perniagaan", "Business name")}</label><input name="businessName" defaultValue={p?.businessName || "D'Teratak Bak"} className="input" /></div>
            <div><label className="label">{L("Nombor telefon", "Phone number")}</label><input name="phone" defaultValue={p?.phone || ownerDefaults.phone} className="input" placeholder="0123456789" /></div>
            <div><label className="label">WhatsApp</label><input name="whatsapp" defaultValue={p?.whatsapp || ownerDefaults.phone} className="input" placeholder="0123456789" /></div>
            <div><label className="label">{L("Emel", "Email")}</label><input name="email" type="email" defaultValue={p?.email || ownerDefaults.email} className="input" /></div>
            <div><label className="label">{L("Waktu operasi", "Operating hours")}</label><input name="operatingHours" defaultValue={p?.operatingHours || ""} className="input" placeholder="9:00 am – 9:00 pm" /></div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4">
          <div><label className="label">{L("Alamat perniagaan", "Business address")}</label><input name="businessAddress" defaultValue={p?.businessAddress || ""} className="input" /></div>
          <div><label className="label">Google Maps URL</label><input name="mapsUrl" defaultValue={p?.mapsUrl || ""} className="input" placeholder="https://maps.google.com/..." /></div>
          <div><label className="label">{L("Penerangan ringkas", "Short description")}</label><textarea name="shortDescription" rows={2} defaultValue={p?.shortDescription || ""} className="input" /></div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold text-[#123D32]">{L("Media Sosial", "Social Media")}</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div><label className="label">Facebook URL</label><input name="facebookUrl" defaultValue={p?.facebookUrl || ""} className="input" /></div>
          <div><label className="label">Instagram URL</label><input name="instagramUrl" defaultValue={p?.instagramUrl || ""} className="input" /></div>
          <div><label className="label">TikTok URL</label><input name="tiktokUrl" defaultValue={p?.tiktokUrl || ""} className="input" /></div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold text-[#123D32]">{L("Kawalan Paparan Awam", "Public Visibility Controls")}</h3>
        <label className="mb-3 flex items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" name="isPlatformContact" defaultChecked={isPlatform} className="mt-1" />
          <span>
            {L(
              "Guna profil ini sebagai maklumat hubungan rasmi pada halaman awam Hubungi Kami (untuk pemilik perniagaan utama D'Teratak Bak).",
              "Use this profile as the official contact on the public Contact Us page (for the main D'Teratak Bak business owner)."
            )}
          </span>
        </label>
        <p className="mt-1 text-xs text-gray-500">{L("Pilih maklumat yang dipaparkan secara awam di halaman Hubungi Kami.", "Choose which details appear publicly on the Contact Us page.")}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {visibility("showPhone", L("Paparkan telefon", "Show phone"), p?.showPhone ?? true)}
          {visibility("showWhatsapp", L("Paparkan WhatsApp", "Show WhatsApp"), p?.showWhatsapp ?? true)}
          {visibility("showEmail", L("Paparkan emel", "Show email"), p?.showEmail ?? true)}
          {visibility("showAddress", L("Paparkan alamat", "Show address"), p?.showAddress ?? false)}
          {visibility("showMaps", L("Paparkan peta", "Show map"), p?.showMaps ?? false)}
          {visibility("showHours", L("Paparkan waktu operasi", "Show hours"), p?.showHours ?? true)}
          {visibility("showSocial", L("Paparkan media sosial", "Show social"), p?.showSocial ?? true)}
        </div>
      </div>

      {saved && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{L("Profil perniagaan disimpan — halaman Hubungi Kami dikemas kini serta-merta.", "Business profile saved — the Contact Us page updates immediately.")}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={saving} className="btn-primary">{saving ? "..." : L("Simpan Profil Perniagaan", "Save Business Profile")}</button>
    </form>
  );
}
