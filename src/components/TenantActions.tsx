"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Wallet, CalendarX, Save } from "lucide-react";
import { fmtMYR } from "@/lib/i18n";
import { waLink } from "@/lib/utils";

export default function TenantActions({
  lang, tenancy,
}: {
  lang: "bm" | "en";
  tenancy: {
    id: string; monthlyRent: number; paymentDueDay: number; roomOrUnit: string; tenancyEnd: string;
    status: string; tenantWhatsapp: string; tenantName: string; propertyName: string;
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [chgenOpen, setChgenOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function post(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    const res = await fetch("/api/tenancies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenancyId: tenancy.id, action, ...extra }),
    });
    const data = await res.json();
    setBusy(false);
    router.refresh();
    return data;
  }

  const waMsg = `Salam sejahtera ${tenancy.tenantName}! Saya ingin berbincang mengenai sewaan ${tenancy.propertyName}. Terima kasih.`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setEditOpen(!editOpen)} className="btn-outline !py-1.5 text-sm"><Save size={14} /> {L("Kemas kini", "Update")}</button>
        <button onClick={() => setChgenOpen(!chgenOpen)} className="btn-outline !py-1.5 text-sm"><Wallet size={14} /> {L("Caj & Bayaran", "Charges")}</button>
        {tenancy.tenantWhatsapp && (
          <button onClick={() => setMsgOpen(!msgOpen)} className="btn-outline !py-1.5 text-sm"><MessageCircle size={14} /> WhatsApp</button>
        )}
        {["ACTIVE", "UPCOMING"].includes(tenancy.status) && (
          <button disabled={busy} onClick={() => post("END")} className="btn-danger !py-1.5 text-sm"><CalendarX size={14} /> {L("Tamatkan Sewaan", "End Tenancy")}</button>
        )}
      </div>

      {editOpen && (
        <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); await post("UPDATE", {
          monthlyRent: f.get("monthlyRent"), paymentDueDay: f.get("paymentDueDay"),
          roomOrUnit: f.get("roomOrUnit"), tenancyEnd: f.get("tenancyEnd") || null,
        }); setEditOpen(false); }} className="grid grid-cols-2 gap-3 rounded-lg border border-gray-200 p-3">
          <div><label className="label">{L("Sewa (RM)", "Rent (RM)")}</label><input name="monthlyRent" type="number" step="0.01" defaultValue={tenancy.monthlyRent} className="input" /></div>
          <div><label className="label">{L("Hari akhir", "Due day")}</label><input name="paymentDueDay" type="number" min={1} max={28} defaultValue={tenancy.paymentDueDay} className="input" /></div>
          <div><label className="label">{L("Bilik / unit", "Room / unit")}</label><input name="roomOrUnit" defaultValue={tenancy.roomOrUnit} className="input" /></div>
          <div><label className="label">{L("Tarikh tamat", "End date")}</label><input name="tenancyEnd" type="date" defaultValue={tenancy.tenancyEnd?.slice(0, 10) || ""} className="input" /></div>
          <button className="btn-primary col-span-2 !py-1.5 text-sm">{L("Simpan", "Save")}</button>
        </form>
      )}

      {chgenOpen && (
        <div className="space-y-3 rounded-lg border border-gray-200 p-3">
          <button disabled={busy} onClick={async () => { const r = await post("GENERATE_CHARGES", { months: 12 }); setMsg(L(`${r.created || 0} caj bahana dijana.`, `${r.created || 0} charge(s) created.`)); }}
            className="btn-primary !py-1.5 text-sm w-full">
            {L("Jana Caj Sewa Bulanan (idempotent)", "Generate Monthly Rent Charges (idempotent)")}
          </button>
          <AddChargeForm lang={lang} onSubmit={async (d) => { await post("ADD_CHARGE", d); }} />
          {msg && <p className="text-sm text-emerald-600">{msg}</p>}
        </div>
      )}

      {msgOpen && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
          <a target="_blank" rel="noreferrer" href={waLink(tenancy.tenantWhatsapp, waMsg)} className="badge bg-[#145C43] text-white">
            {L("Buka WhatsApp", "Open WhatsApp")}
          </a>
          <p className="mt-2 text-xs text-gray-400">{L("Anda perlu tekan Hantar dalam WhatsApp.", "You must press Send in WhatsApp.")}</p>
        </div>
      )}
    </div>
  );
}

function AddChargeForm({ lang, onSubmit }: { lang: "bm" | "en"; onSubmit: (d: Record<string, unknown>) => Promise<void> }) {
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); const f = new FormData(e.currentTarget);
      await onSubmit({ category: f.get("category"), amountDue: f.get("amountDue"), dueDate: f.get("dueDate"), billingPeriod: f.get("billingPeriod") || undefined });
      setBusy(false); }} className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <label className="label">{L("Kategori", "Category")}</label>
        <select name="category" className="input">
          <option value="ELECTRICITY">{L("Elektrik", "Electricity")}</option>
          <option value="WATER">{L("Air", "Water")}</option>
          <option value="INTERNET">{L("Internet", "Internet")}</option>
          <option value="MAINTENANCE">{L("Penyelenggaraan", "Maintenance")}</option>
          <option value="DEPOSIT">{L("Deposit", "Deposit")}</option>
          <option value="RENT">{L("Sewa", "Rent")}</option>
          <option value="OTHER">{L("Lain-lain", "Other")}</option>
        </select>
      </div>
      <div><label className="label">{L("Amaun (RM)", "Amount (RM)")}</label><input name="amountDue" type="number" step="0.01" required className="input" /></div>
      <div><label className="label">{L("Tarikh akhir", "Due date")}</label><input name="dueDate" type="date" required className="input" /></div>
      <div><label className="label">{L("Tempoh bil (YYYY-MM)", "Billing period (YYYY-MM)")}</label><input name="billingPeriod" className="input" placeholder="2026-12" /></div>
      <button disabled={busy} className="btn-outline col-span-2 !py-1.5 text-sm">+ {L("Tambah Caj", "Add Charge")}</button>
    </form>
  );
}
