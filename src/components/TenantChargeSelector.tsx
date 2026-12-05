"use client";

import { useEffect, useMemo, useState } from "react";
import { fmtMYR, fmtDate } from "@/lib/i18n";
import { Loader2, Search, MessageCircle } from "lucide-react";

type Charge = {
  id: string; category: string; description: string | null; billingPeriod: string;
  amountDue: number; paidSoFar: number; outstanding: number; dueDate: string; status: string;
  notes: string | null;
};

const CAT_GROUPS: { group: [string, string]; cats: [string, string, string][] }[] = [
  { group: ["Sewa", "Rental"], cats: [["RENT", "Sewa Bulanan", "Monthly Rental"], ["ADVANCE_RENT", "Sewa Pendahuluan", "Advance Rental"]] },
  { group: ["Utiliti", "Utilities"], cats: [["ELECTRICITY", "Bil Elektrik", "Electricity Bill"], ["WATER", "Bil Air", "Water Bill"], ["INTERNET", "Bil Internet", "Internet Bill"]] },
  { group: ["Deposit", "Deposits"], cats: [["DEPOSIT", "Deposit Keselamatan", "Security Deposit"], ["KEY_DEPOSIT", "Deposit Kunci", "Key Deposit"]] },
  { group: ["Penyelenggaraan & Caj", "Maintenance & Charges"], cats: [["MAINTENANCE", "Caj Penyelenggaraan", "Maintenance Charges"], ["REPAIR", "Caj Pembaikan", "Repair Charges"], ["CLEANING", "Caj Pembersihan", "Cleaning Charges"]] },
  { group: ["Lain-lain", "Other Payments"], cats: [["OTHER", "Lain-lain", "Other Payment"]] },
];

const CAT_LABEL: Record<string, [string, string]> = {
  RENT: ["Sewa Bulanan", "Monthly Rental"],
  ELECTRICITY: ["Bil Elektrik", "Electricity Bill"],
  WATER: ["Bil Air", "Water Bill"],
  INTERNET: ["Bil Internet", "Internet Bill"],
  MAINTENANCE: ["Caj Penyelenggaraan", "Maintenance Charges"],
  DEPOSIT: ["Deposit Keselamatan", "Security Deposit"],
  KEY_DEPOSIT: ["Deposit Kunci", "Key Deposit"],
  ADVANCE_RENT: ["Sewa Pendahuluan", "Advance Rental"],
  REPAIR: ["Caj Pembaikan", "Repair Charges"],
  CLEANING: ["Caj Pembersihan", "Cleaning Charges"],
  OTHER: ["Lain-lain", "Other Payment"],
};

export default function TenantChargeSelector({
  lang, charges, propertyCoords, onSelectionChange,
}: {
  lang: "bm" | "en";
  charges: Charge[];
  propertyCoords: { lat: number; lon: number } | null;
  onSelectionChange?: (selected: Charge[], total: number) => void;
}) {
  const [payType, setPayType] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const filtered = payType ? charges.filter((c) => c.category === payType) : [];
  const totalSelected = charges.filter((c) => selected.has(c.id)).reduce((s, c) => s + c.outstanding, 0);

  useEffect(() => {
    const sel = charges.filter((c) => selected.has(c.id));
    onSelectionChange?.(sel, totalSelected);
  }, [selected]);

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }

  return (
    <div className="space-y-4">
      {/* Dropdown 1 — Payment Type */}
      <div>
        <label className="label">{L("Jenis Bayaran", "Payment Type")} *</label>
        <select value={payType} onChange={(e) => { setPayType(e.target.value); setSelected(new Set()); }} className="input" required>
          <option value="">{L("Pilih jenis bayaran", "Select payment type")}</option>
          {CAT_GROUPS.map((g) => (
            <optgroup key={g.group[0]} label={lang === "en" ? g.group[1] : g.group[0]}>
              {g.cats.map(([v, bm, en]) => <option key={v} value={v}>{lang === "en" ? en : bm}</option>)}
            </optgroup>
          ))}
        </select>
      </div>

      {payType === "OTHER" ? (
        <div className="rounded-lg bg-gray-50 p-4 text-sm space-y-3">
          <p className="font-medium text-gray-700">{L("Bayaran Lain-lain", "Other Payment")}</p>
          <p className="text-xs text-gray-500">{L("Bayaran ini akan dihantar sebagai bayaran tak ditugaskan untuk semakan pemilik.", "This will be submitted as an unallocated payment for owner review.")}</p>
          <div>
            <label className="label">{L("Tujuan bayaran", "Payment purpose")} *</label>
            <select name="otherPurpose" className="input" required>
              <option value="">{L("Pilih tujuan", "Select purpose")}</option>
              <option value="ADVANCE_RENT">{L("Sewa Pendahuluan", "Advance Rental")}</option>
              <option value="DEPOSIT">{L("Deposit", "Deposit")}</option>
              <option value="MAINTENANCE">{L("Caj penyelenggaraan dipersetujui", "Agreed maintenance charge")}</option>
              <option value="OTHER">{L("Caj lain yang dipersetujui", "Other agreed charge")}</option>
            </select>
          </div>
          <div>
            <label className="label">{L("Penerangan", "Description")}</label>
            <input name="otherDescription" className="input" />
          </div>
        </div>
      ) : payType ? (
        /* Dropdown 2 — Select Bill / Charge (multi-select with checkboxes) */
        <div className="rounded-lg border border-gray-200 p-4">
          <p className="mb-2 text-sm font-bold text-[#123D32]">
            {L("Pilih Bil / Caj", "Select Bill / Charge")}{" "}
            {filtered.length > 0 && <span className="text-xs font-normal text-gray-500">({L("pilih satu atau lebih", "select one or more")})</span>}
          </p>
          {filtered.length === 0 ? (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              <p>{L("Tiada bil atau caj tertunggak untuk jenis bayaran ini.", "No outstanding bills or charges are available for this payment type.")}</p>
              <a href="/tenant/contact" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#145C43] hover:underline">
                <MessageCircle size={13} /> {L("Hubungi Pemilik", "Contact Owner")}
              </a>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((c) => (
                <label key={c.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-100 p-3 hover:bg-gray-50">
                  <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} className="mt-1 h-4 w-4" />
                  <div className="flex-1 text-sm">
                    <p className="font-medium text-[#123D32]">
                      {(CAT_LABEL[c.category]?.[lang === "en" ? 1 : 0] || c.category)}
                      {c.description ? ` — ${c.description}` : ""} {c.billingPeriod}
                    </p>
                    <p className="text-xs text-gray-500">
                      {L("Jumlah asal", "Original")}: {fmtMYR(c.amountDue)} · {L("Telah dibayar", "Paid")}: {fmtMYR(c.paidSoFar)} · {L("Tunggakan", "Outstanding")}: <b className="text-red-600">{fmtMYR(c.outstanding)}</b>
                    </p>
                    <p className="text-xs text-gray-400">{L("Tarikh akhir", "Due")}: {fmtDate(c.dueDate, lang)} · {c.status}</p>
                    {c.notes && <p className="mt-1 text-xs text-gray-500">{c.notes}</p>}
                  </div>
                </label>
              ))}
            </div>
          )}
          {selected.size > 0 && (
            <p className="mt-3 rounded-lg bg-[#E8F4EC] p-3 text-sm font-semibold text-[#123D32]">
              {L("Jumlah dipilih", "Selected total")}: {fmtMYR(totalSelected)}
            </p>
          )}
        </div>
      ) : null}

      {/* hidden inputs for submission */}
      <input type="hidden" name="chargeIds" value={Array.from(selected).join(",")} />
    </div>
  );
}
