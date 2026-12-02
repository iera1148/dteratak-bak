"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Plus } from "lucide-react";

export default function MaintenanceReportForm({ lang }: { lang: "bm" | "en" }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const categories = [
    ["PLUMBING", L("Paip / air", "Plumbing")],
    ["ELECTRICAL", L("Elektrik", "Electrical")],
    ["FURNITURE", L("Perabot", "Furniture")],
    ["APPLIANCES", L("Peralatan", "Appliances")],
    ["STRUCTURAL", L("Struktur", "Structural")],
    ["INTERNET", L("Internet", "Internet")],
    ["GENERAL", L("Am", "General")],
    ["OTHER", L("Lain-lain", "Other")],
  ];

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/documents", { method: "POST", body: form });
    const data = await res.json();
    if (res.ok) setPhoto(data.storagePath);
    else setError(data.error === "FILE_TOO_LARGE" ? L("Fail melebihi 5MB.", "File exceeds 5MB.") : L("Fail tidak sah.", "Invalid file."));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"), description: form.get("description"),
        category: form.get("category"), imageStoragePath: photo,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      setError(L("Ralat berlaku.", "An error occurred."));
      return;
    }
    setShow(false);
    setPhoto(null);
    (e.currentTarget as HTMLFormElement).reset();
    router.refresh();
  }

  if (!show) {
    return (
      <button onClick={() => setShow(true)} className="btn-primary"><Plus size={15} /> {L("Hantar Laporan", "Submit Report")}</button>
    );
  }

  return (
    <form onSubmit={submit} className="card grid grid-cols-2 gap-4 p-5">
      <div className="col-span-2"><label className="label">{L("Tajuk isu", "Issue title")} *</label><input name="title" required className="input" /></div>
      <div className="col-span-2"><label className="label">{L("Penerangan isu", "Issue description")} *</label><textarea name="description" rows={3} required className="input" /></div>
      <div>
        <label className="label">{L("Kategori", "Category")} *</label>
        <select name="category" className="input">{categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div>
        <label className="label">{L("Gambar (pilihan)", "Photo (optional)")}</label>
        <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={uploadPhoto} className="input" />
        {photo && <p className="mt-1 text-xs text-emerald-600">{L("Gambar dilampirkan.", "Photo attached.")}</p>}
      </div>
      {error && <p className="col-span-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="btn-primary col-span-2">{busy ? "..." : L("Hantar Laporan", "Submit Report")}</button>
      <button type="button" onClick={() => setShow(false)} className="col-span-2 text-sm text-gray-400 hover:text-gray-600">{L("Batal", "Cancel")}</button>
    </form>
  );
}
