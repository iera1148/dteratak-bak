"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import InvitationSuccessCard from "@/components/InvitationSuccessCard";
import { KeyRound } from "lucide-react";
import { fmtDateTime } from "@/lib/i18n";
import { waLink } from "@/lib/utils";

export default function InviteTenantForm({
  lang,
  properties,
  ownerInfo,
}: {
  lang: "bm" | "en";
  properties: { id: string; propertyName: string; propertyAddress?: string; occupancyStatus?: string }[];
  ownerInfo?: { name: string; phone: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    pin: string; expiresAt: string; propertyName: string; propertyAddress: string;
    tenantName: string; tenantPhone: string; tenantEmail: string; invitationId: string;
  } | null>(null);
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
    const sel = properties.find((p) => p.id === form.get("propertyId"));
    setResult({
      pin: data.pin, expiresAt: data.expiresAt,
      propertyName: sel?.propertyName || "",
      propertyAddress: sel?.propertyAddress || "",
      tenantName: String(form.get("intendedTenantName") || ""),
      tenantPhone: String(form.get("intendedPhone") || ""),
      tenantEmail: String(form.get("intendedEmail") || ""),
      invitationId: data.invitationId,
    });
    (e.currentTarget as HTMLFormElement).reset();
    router.refresh();
  }

  // full success card with communication buttons rendered below (InvitationSuccessCard)

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h3 className="font-bold text-[#123D32]">{L("Jana PIN Jemputan Penyewa", "Generate Tenant Invitation PIN")}</h3>
        <p className="mt-1 text-sm text-gray-500">
          {L("PIN dipaparkan sekali sahaja selepas dijana. Simpan dan kongsi dengan penyewa anda.", "The PIN is shown only once after generation. Save it and share it with your tenant.")}
        </p>

              {result && (
        <InvitationSuccessCard
          lang={lang}
          result={result}
          ownerInfo={ownerInfo}
          onClose={() => setResult(null)}
        />
      )}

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
          <div>
            <label className="label">{L("Tempoh sah jemputan", "Invitation validity")}</label>
            <select name="expiryDays" defaultValue="7" className="input">
              <option value="1">{L("24 jam", "24 hours")}</option>
              <option value="3">{L("3 hari", "3 days")}</option>
              <option value="7">{L("7 hari", "7 days")}</option>
              <option value="14">{L("14 hari", "14 days")}</option>
              <option value="30">{L("30 hari", "30 days")}</option>
            </select>
          </div>
          <button disabled={busy} className="btn-primary col-span-2 flex items-center justify-center gap-2">
            <KeyRound size={16} /> {busy ? "..." : L("Jana PIN", "Generate PIN")}
      </button>
        </form>
      </div>
    </div>
  );
}
