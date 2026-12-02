"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Copy, Share2, Ban } from "lucide-react";
import { fmtDateTime } from "@/lib/i18n";
import { waLink } from "@/lib/utils";

export default function InviteTenantForm({ lang, properties }: { lang: "bm" | "en"; properties: { id: string; propertyName: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ pin: string; expiresAt: string; propertyName: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: form.get("propertyId"),
        intendedTenantName: form.get("intendedTenantName"),
        intendedEmail: form.get("intendedEmail"),
        intendedPhone: form.get("intendedPhone"),
        monthlyRent: form.get("monthlyRent"),
        paymentDueDay: form.get("paymentDueDay"),
        tenancyStart: form.get("tenancyStart"),
        tenancyEnd: form.get("tenancyEnd") || null,
        roomOrUnit: form.get("roomOrUnit"),
        expiryDays: form.get("expiryDays"),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(L("Ralat berlaku. Sila semak medan.", "An error occurred. Please check the fields."));
      return;
    }
    const propertyName = properties.find((p) => p.id === form.get("propertyId"))?.propertyName || "";
    setResult({ pin: data.pin, expiresAt: data.expiresAt, propertyName });
    (e.currentTarget as HTMLFormElement).reset();
    router.refresh();
  }

  const waShare = result
    ? waLink("", `Salam sejahtera! Berikut ialah PIN jemputan D'Teratak Bak anda untuk ${result.propertyName}: ${result.pin}. PIN luput pada ${new Date(result.expiresAt).toLocaleDateString("ms-MY")}. Sila daftar di laman D'Teratak Bak.`)
    : null;

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h3 className="font-bold text-[#123D32]">{L("Jana PIN Jemputan Penyewa", "Generate Tenant Invitation PIN")}</h3>
        <p className="mt-1 text-sm text-gray-500">
          {L("PIN dipaparkan sekali sahaja selepas dijana. Simpan dan kongsi dengan penyewa anda.", "The PIN is shown only once after generation. Save it and share it with your tenant.")}
        </p>

        {result && (
          <div className="mt-4 rounded-xl border-2 border-[#C5A46D] bg-[#FAF8F2] p-5 text-center">
            <p className="text-sm text-gray-500">{L("PIN jemputan", "Invitation PIN")} — {result.propertyName}</p>
            <p className="mt-2 font-mono text-4xl font-bold tracking-widest text-[#123D32]">{result.pin}</p>
            <p className="mt-2 text-xs text-gray-400">{L("Luput", "Expires")}: {fmtDateTime(result.expiresAt, lang)}</p>
            <div className="mt-4 flex justify-center gap-2">
              <button onClick={() => { navigator.clipboard.writeText(result.pin); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="btn-outline !py-1.5 text-sm">
                <Copy size={14} /> {copied ? L("Disalin!", "Copied!") : L("Salin PIN", "Copy PIN")}
              </button>
              {waShare && (
                <a href={waShare.replace("https://wa.me/?text=", "https://wa.me/?text=")} target="_blank" rel="noreferrer" className="btn-primary !py-1.5 text-sm">
                  <Share2 size={14} /> WhatsApp
                </a>
              )}
            </div>
            <p className="mt-3 text-xs text-amber-600">{L("Simpan PIN ini sekarang — ia tidak akan dipaparkan lagi.", "Save this PIN now — it will not be shown again.")}</p>
          </div>
        )}
        {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <form onSubmit={submit} className="mt-5 grid grid-cols-2 gap-4">
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Properti sewaan", "Rental property")} *</label>
            <select name="propertyId" required className="input">
              {properties.map((p) => <option key={p.id} value={p.id}>{p.propertyName}</option>)}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Nama penyewa (dijangka)", "Intended tenant name")} *</label>
            <input name="intendedTenantName" required className="input" />
          </div>
          <div><label className="label">{L("Sewa bulanan (RM)", "Monthly rental amount (RM)")} *</label><input name="monthlyRent" type="number" step="0.01" required className="input" /></div>
          <div><label className="label">{L("Hari akhir bayaran sewa", "Rental due day")}</label><input name="paymentDueDay" type="number" min={1} max={28} defaultValue={1} className="input" /></div>
          <div><label className="label">{L("Tarikh mula sewaan", "Tenancy start date")} *</label><input name="tenancyStart" type="date" required className="input" /></div>
          <div><label className="label">{L("Tarikh tamat sewaan", "Tenancy end date")}</label><input name="tenancyEnd" type="date" className="input" /></div>
          <div><label className="label">{L("Emel penyewa", "Tenant email")}</label><input name="intendedEmail" type="email" className="input" /></div>
          <div><label className="label">{L("Telefon penyewa", "Tenant phone")}</label><input name="intendedPhone" className="input" /></div>
          <div><label className="label">{L("Bilik / unit", "Room / unit")}</label><input name="roomOrUnit" className="input" /></div>
          <div><label className="label">{L("Tempoh sah (hari)", "Validity period (days)")}</label><input name="expiryDays" type="number" min={1} max={90} defaultValue={7} className="input" /></div>
          <button disabled={busy} className="btn-primary col-span-2 flex items-center justify-center gap-2">
            <KeyRound size={16} /> {busy ? "..." : L("Jana PIN", "Generate PIN")}
      </button>
        </form>
      </div>
    </div>
  );
}
