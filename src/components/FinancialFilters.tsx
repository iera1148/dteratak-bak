"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FileDown, Download } from "lucide-react";
import { fmtMYR, t } from "@/lib/i18n";

export default function FinancialFilters({ lang, properties }: { lang: "bm" | "en"; properties: { id: string; propertyName: string }[] }) {
  const router = useRouter();
  const [preset, setPreset] = useState("this_month");
  const [propertyId, setPropertyId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  function datesFor(p: string): { from?: string; to?: string } {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const fmt = (d: Date) => d.toISOString().split("T")[0];
    switch (p) {
      case "this_month": return { from: fmt(new Date(y, m, 1)), to: fmt(new Date(y, m + 1, 0)) };
      case "last_month": return { from: fmt(new Date(y, m - 1, 1)), to: fmt(new Date(y, m, 0)) };
      case "last3": return { from: fmt(new Date(y, m - 2, 1)), to: fmt(new Date(y, m + 1, 0)) };
      case "last6": return { from: fmt(new Date(y, m - 5, 1)), to: fmt(new Date(y, m + 1, 0)) };
      case "this_year": return { from: fmt(new Date(y, 0, 1)), to: fmt(new Date(y, 11, 31)) };
      case "custom": return { from, to };
      default: return {};
    }
  }

  function buildQuery() {
    const d = datesFor(preset);
    const params = new URLSearchParams();
    if (propertyId) params.set("propertyId", propertyId);
    if (d.from) params.set("from", d.from);
    if (d.to) params.set("to", d.to);
    return params.toString();
  }

  const query = buildQuery();
  const presets = [
    ["this_month", L("Bulan ini", "This month")],
    ["last_month", L("Bulan lepas", "Previous month")],
    ["last3", L("3 bulan lepas", "Last 3 months")],
    ["last6", L("6 bulan lepas", "Last 6 months")],
    ["this_year", L("Tahun ini", "This year")],
    ["custom", L("Tempoh tersuai", "Custom range")],
  ];

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="label">{t("fin_all_properties", lang)}</label>
          <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="input">
            <option value="">{t("fin_all_properties", lang)}</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.propertyName}</option>)}
          </select>
        </div>
        <div>
          <label className="label">{t("fin_period", lang)}</label>
          <div className="flex flex-wrap gap-1">
            {presets.map(([v, label]) => (
              <button key={v} onClick={() => setPreset(v)}
                className={`rounded-full px-3 py-1.5 text-sm ${preset === v ? "bg-[#145C43] text-white" : "bg-gray-100 text-gray-600"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {preset === "custom" && (
          <>
            <div><label className="label">{L("Dari", "From")}</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Hingga", "To")}</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input" /></div>
          </>
        )}
        <div className="flex gap-2">
          <button onClick={() => router.push(`/owner/financial?${query}`)} className="btn-primary">{L("Terapkan", "Apply")}</button>
          <a href={`/api/exports?format=xlsx&${query}`} className="btn-outline"><FileSpreadsheet size={15} /> {L("Eksport Excel", "Export Excel")}</a>
          <a href={`/api/exports?format=pdf&${query}`} className="btn-gold"><FileDown size={15} /> {L("Eksport PDF", "Export PDF")}</a>
        </div>
      </div>
    </div>
  );
}
