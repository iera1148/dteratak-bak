"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

export default function AgreementUploadForm({ lang, tenancies }: { lang: "bm" | "en"; tenancies: { id: string; label: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (tenancies.length === 0) {
    return <p className="card p-5 text-sm text-gray-500">{L("Tiada sewaan aktif.", "No active tenancies.")}</p>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/documents", { method: "PUT", body: new FormData(e.currentTarget as HTMLFormElement) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        INVALID_FILE_TYPE: L("Fail mesti dalam format PDF.", "File must be a PDF."),
        FILE_TOO_LARGE: L("Fail melebihi 10MB.", "File exceeds 10MB."),
        MISSING_FIELDS: L("Sila lengkapkan semua medan.", "Please complete all fields."),
      };
      setError(map[data.error] || L("Ralat berlaku.", "An error occurred."));
      return;
    }
    (e.currentTarget as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card grid grid-cols-2 gap-4 p-5">
      <div className="col-span-2">
        <label className="label">{L("Sewaan", "Tenancy")}</label>
        <select name="tenancyId" className="input" required>
          {tenancies.map((tc) => <option key={tc.id} value={tc.id}>{tc.label}</option>)}
        </select>
      </div>
      <div className="col-span-2"><label className="label">{L("Tajuk perjanjian", "Agreement title")} *</label><input name="documentTitle" required className="input" /></div>
      <div><label className="label">{L("Tarikh mula", "Start date")} *</label><input name="startDate" type="date" required className="input" /></div>
      <div><label className="label">{L("Tarikh tamat", "End date")}</label><input name="endDate" type="date" className="input" /></div>
      <div className="col-span-2"><label className="label">{L("Dokumen PDF", "PDF document")} *</label><input name="file" type="file" accept=".pdf" required className="input" /></div>
      {error && <p className="col-span-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="btn-primary col-span-2 flex items-center justify-center gap-2"><Upload size={15} /> {busy ? "..." : L("Muat Naik Perjanjian", "Upload Agreement")}</button>
      <p className="col-span-2 text-xs text-gray-400">{L("Memuat naik dokumen bukanlah fungsi tandatangan digital yang mengikat secara sah.", "Uploading a document is not a legally binding digital signature function.")}</p>
    </form>
  );
}
