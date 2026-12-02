"use client";

import { useState } from "react";
import { Search } from "lucide-react";

export default function TrackLookup({ lang }: { lang: "bm" | "en" }) {
  const [ref, setRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    const res = await fetch("/api/bookings/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: ref }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(
        data.error === "NOT_FOUND"
          ? L("Tempahan tidak dijumpai. Sila semak No. Tempahan anda.", "Booking not found. Please check your booking reference.")
          : L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again.")
      );
      return;
    }
    setResult(data.trackingPath);
  }

  return (
    <div className="mx-auto max-w-lg">
      <form onSubmit={submit} className="card p-6">
        <div className="flex gap-2">
          <input value={ref} onChange={(e) => setRef(e.target.value)} className="input" placeholder="DTB-2026-0001" required />
          <button disabled={loading} className="btn-primary shrink-0"><Search size={16} /> {L("Semak", "Track")}</button>
        </div>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {result && (
          <div className="mt-4 rounded-lg bg-[#E8F4EC] p-4">
            <p className="text-sm font-medium text-[#123D32]">
              {L("Tempahan dijumpai. Buka halaman penjejakan selamat anda:", "Booking found. Open your secure tracking page:")}
            </p>
            <a href={result} className="mt-2 inline-block btn-primary">{L("Buka Penjejakan", "Open Tracking")}</a>
          </div>
        )}
      </form>
      <p className="mt-4 text-center text-sm text-gray-500">
        {L(
          "Untuk keselamatan, tempahan diakses melalui pautan selamat yang tidak dapat diramal. Jika anda kehilangan pautan, masukkan No. Tempahan di atas atau hubungi pemilik anda.",
          "For security, bookings are accessed via an unguessable secure link. If you lose your link, enter your Booking Reference above or contact your owner."
        )}
      </p>
    </div>
  );
}
