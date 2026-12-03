"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Save, Wand2, Upload, Eye, Send } from "lucide-react";
import { defaultTemplate, formatDuration, type Clause } from "@/lib/agreement-template";
import { fmtMYR } from "@/lib/i18n";

export default function AgreementWizard({
  lang,
  tenancies,
}: {
  lang: "bm" | "en";
  tenancies: { id: string; label: string; propertyName: string; tenantName: string; tenantPhone: string; tenantEmail: string; monthlyRent: number; paymentDueDay: number; tenancyStart: string; tenancyEnd: string; roomOrUnit: string; ownerName: string; ownerPhone: string; ownerEmail: string }[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; ref: string; content: Clause[]; terms: any; monthlyRent: number; securityDeposit: number; utilityDeposit: number; advanceRental: number; landlordAddress: string } | null>(null);
  const [docLang, setDocLang] = useState<"bm" | "en">(lang);
  const [clauses, setClauses] = useState<Clause[]>([]);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const [tenancyId, setTenancyId] = useState("");
  const [landlordAddress, setLandlordAddress] = useState("");
  const [monthlyRent, setMonthlyRent] = useState("");
  const [securityDeposit, setSecurityDeposit] = useState("");
  const [utilityDeposit, setUtilityDeposit] = useState("");
  const [advanceRental, setAdvanceRental] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [noticeDays, setNoticeDays] = useState("60");
  const [houseRules, setHouseRules] = useState("");
  const [additionalTerms, setAdditionalTerms] = useState("");

  const sel = tenancies.find((t) => t.id === tenancyId);
  const months = start && end ? formatDuration(start, end, lang) : "—";
  const totalInitial =
    (parseFloat(securityDeposit) || 0) + (parseFloat(utilityDeposit) || 0) + (parseFloat(advanceRental) || 0);

  function prefill() {
    if (!sel) return;
    setMonthlyRent(String(sel.monthlyRent));
    setSecurityDeposit(String(sel.monthlyRent * 2));
    setUtilityDeposit(String(sel.monthlyRent / 2));
    setAdvanceRental(String(sel.monthlyRent));
    setDueDay(String(sel.paymentDueDay));
    setStart(sel.tenancyStart.slice(0, 10));
    setEnd(sel.tenancyEnd?.slice(0, 10) || "");
  }

  async function createDraft() {
    if (!sel) return;
    setBusy(true);
    setError(null);
    const content = defaultTemplate(docLang);
    const res = await fetch("/api/agreements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_DRAFT",
        tenancyId: sel.id,
        language: docLang,
        content,
        landlordAddress,
        monthlyRent: parseFloat(monthlyRent),
        securityDeposit: parseFloat(securityDeposit),
        utilityDeposit: parseFloat(utilityDeposit),
        advanceRental: parseFloat(advanceRental),
        dueDay: parseInt(dueDay) || sel.paymentDueDay,
        tenancyStartDate: start,
        tenancyEndDate: end || null,
        noticePeriodDays: parseInt(noticeDays) || 60,
        houseRules,
        additionalTerms,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(L("Ralat berlaku.", "An error occurred."));
      return;
    }
    setCreated({
      id: data.agreement.id,
      ref: data.agreement.agreementReference,
      content,
      terms: JSON.parse(data.agreement.rentalTermsSnapshot),
      monthlyRent: data.agreement.monthlyRent,
      securityDeposit: data.agreement.securityDeposit,
      utilityDeposit: data.agreement.utilityDeposit,
      advanceRental: data.agreement.advanceRental,
      landlordAddress,
    });
    setStep(2);
    router.refresh();
  }

  function updateClause(i: number, field: "title" | "body", value: string) {
    if (!created) return;
    const next = created.content.map((c, idx) => (idx === i ? { ...c, [field]: value } : c));
    setCreated({ ...created, content: next });
  }

  function restoreDefault() {
    if (!created) return;
    setCreated({ ...created, content: defaultTemplate(docLang) });
  }

  async function saveDraft() {
    setBusy(true);
    await fetch(`/api/agreements/${created!.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_DRAFT", agreementContent: created!.content }),
    });
    setBusy(false);
    alert(L("Draf disimpan.", "Draft saved."));
  }

  async function generatePdf() {
    setBusy(true);
    // persist clauses first, then generate
    await fetch(`/api/agreements/${created!.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_DRAFT", agreementContent: created!.content }),
    });
    const res = await fetch(`/api/agreements/${created!.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "GENERATE_PDF" }),
    });
    setBusy(false);
    if (res.ok) {
      window.open(`/api/agreements/${created!.id}?kind=generated`, "_blank");
      router.refresh();
    } else {
      setError(L("Ralat menjana PDF.", "PDF generation failed."));
    }
  }

  const AGREEMENT_STATUSES: Record<string, [string, string]> = {
    DRAFT: ["Draf", "Draft"],
    GENERATED: ["Dijana", "Generated"],
    AWAITING_SIGNATURE: ["Menunggu Tandatangan", "Awaiting Signature"],
    SIGNED_ACTIVE: ["Salinan Bertandatangan", "Signed Copy Uploaded"],
    EXPIRED: ["Luput", "Expired"],
    TERMINATED: ["Ditetapkan", "Terminated"],
    ARCHIVED: ["Arkib", "Archived"],
  };

  return (
    <div className="space-y-6">
      {/* progress */}
      <div className="flex items-center gap-2 text-sm">
        {[1, 2, 3].map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full font-bold ${step >= s ? "bg-[#145C43] text-white" : "bg-gray-200 text-gray-500"}`}>{s}</span>
            <span className={step >= s ? "font-semibold text-[#123D32]" : "text-gray-400"}>
              {[L("Pilih & Terma", "Select & Terms"), L("Klausa", "Clauses"), L("Pratonton & Jana", "Preview & Generate")][i]}
            </span>
            {i < 2 && <span className="text-gray-300">→</span>}
          </div>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {/* Step 1 */}
      <div className={`card p-6 ${step !== 1 ? "hidden" : ""}`}>
        <h3 className="font-bold text-[#123D32]">{L("Langkah 1 — Pilih penyewa & terma sewaan", "Step 1 — Select tenant & rental terms")}</h3>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">{L("Sewaan", "Tenancy")} *</label>
            <select value={tenancyId} onChange={(e) => { setTenancyId(e.target.value); setTimeout(prefill, 0); }} className="input">
              <option value="">— {L("pilih", "select")} —</option>
              {tenancies.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">{L("Bahasa dokumen", "Document language")}</label>
            <select value={docLang} onChange={(e) => setDocLang(e.target.value as "bm" | "en")} className="input">
              <option value="bm">Bahasa Melayu — Surat Perjanjian Penyewaan Rumah</option>
              <option value="en">English — Residential Tenancy Agreement</option>
            </select>
          </div>
          <div>
            <label className="label">{L("Alamat surat-menyurat pemilik", "Landlord correspondence address")}</label>
            <input value={landlordAddress} onChange={(e) => setLandlordAddress(e.target.value)} className="input" />
          </div>
          {sel && (
            <div className="col-span-2 rounded-lg bg-[#E8F4EC] p-3 text-sm">
              <p><b>{L("Pemilik", "Landlord")}:</b> {sel.ownerName} · {sel.ownerPhone}</p>
              <p><b>{L("Penyewa", "Tenant")}:</b> {sel.tenantName} · {sel.tenantPhone}</p>
              <p><b>{L("Hartanah", "Property")}:</b> {sel.propertyName}{sel.roomOrUnit ? ` — ${sel.roomOrUnit}` : ""}</p>
            </div>
          )}
          <div><label className="label">{L("Sewa bulanan (RM)", "Monthly rent (RM)")}</label><input type="number" step="0.01" value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Hari akhir bayaran", "Due day")}</label><input type="number" min={1} max={28} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Tarikh mula", "Start date")}</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Tarikh tamat", "End date")}</label><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Deposit sekuriti (RM)", "Security deposit (RM)")}</label><input type="number" step="0.01" value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Deposit utiliti (RM)", "Utility deposit (RM)")}</label><input type="number" step="0.01" value={utilityDeposit} onChange={(e) => setUtilityDeposit(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Sewa pendahuluan (RM)", "Advance rental (RM)")}</label><input type="number" step="0.01" value={advanceRental} onChange={(e) => setAdvanceRental(e.target.value)} className="input" /></div>
          <div><label className="label">{L("Tempoh notis (hari)", "Notice period (days)")}</label><input type="number" value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} className="input" /></div>
          <div className="col-span-2"><label className="label">{L("Peraturan rumah (pilihan)", "House rules (optional)")}</label><textarea rows={2} value={houseRules} onChange={(e) => setHouseRules(e.target.value)} className="input" /></div>
          <div className="col-span-2"><label className="label">{L("Terma tambahan (pilihan)", "Additional terms (optional)")}</label><textarea rows={2} value={additionalTerms} onChange={(e) => setAdditionalTerms(e.target.value)} className="input" /></div>
        </div>

        {start && end && (
          <div className="mt-4 rounded-lg bg-[#E8F4EC] p-4 text-sm">
            <p><b>{L("Tempoh sewaan", "Tenancy duration")}:</b> {months}</p>
            <p><b>{L("Jumlah bayaran awal", "Total initial payment")}:</b> {fmtMYR(totalInitial)} ({L("deposit sekuriti + deposit utiliti + sewa pendahuluan", "security + utility deposit + advance rental")})</p>
          </div>
        )}

        <button onClick={createDraft} disabled={busy || !sel} className="btn-primary mt-4">
          <Wand2 size={15} /> {busy ? "..." : L("Cipta Draf Perjanjian", "Create Agreement Draft")}
        </button>
      </div>

      {/* Step 2 — clauses */}
      {created && (
        <div className={`card p-6 ${step !== 2 ? "hidden" : ""}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#123D32]">{L("Langkah 2 — Klausa perjanjian", "Step 2 — Agreement clauses")}</h3>
            <button onClick={restoreDefault} className="btn-outline !py-1.5 text-xs">{L("Pulihkan Klausa Asal", "Restore Default Clauses")}</button>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {L("No. Rujukan", "Reference")}: <b className="font-mono">{created.ref}</b> · {L("edit klausa mengikut keperluan anda", "edit clauses to suit your arrangement")}
          </p>
          <div className="mt-4 max-h-[500px] space-y-3 overflow-y-auto pr-1">
            {created.content.map((c, i) => (
              <div key={i} className="rounded-lg border border-gray-100 p-3">
                <div className="flex gap-2">
                  <span className="w-8 shrink-0 pt-2 text-sm font-bold text-[#145C43]">{c.number}.</span>
                  <div className="flex-1">
                    <input value={c.title} onChange={(e) => updateClause(i, "title", e.target.value)} className="input !py-1.5 text-sm font-semibold" />
                    <textarea value={c.body} onChange={(e) => updateClause(i, "body", e.target.value)} rows={2} className="input mt-1.5 text-sm" />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={saveDraft} disabled={busy} className="btn-outline"><Save size={15} /> {L("Simpan Draf", "Save Draft")}</button>
            <button onClick={() => setStep(3)} className="btn-primary">{L("Seterusnya", "Next")} →</button>
          </div>
        </div>
      )}

      {/* Step 3 — preview & generate */}
      {created && (
        <div className={`card p-6 ${step !== 3 ? "hidden" : ""}`}>
          <h3 className="font-bold text-[#123D32]">{L("Langkah 3 — Pratonton & jana dokumen", "Step 3 — Preview & generate document")}</h3>
          <div className="mt-3 max-h-[420px] overflow-y-auto rounded-lg border bg-white p-5 text-sm">
            <p className="text-center font-bold">{docLang === "bm" ? "SURAT PERJANJIAN PENYEWAAN RUMAH" : "RESIDENTIAL TENANCY AGREEMENT"}</p>
            <p className="mt-1 text-center text-xs text-gray-500">{created.ref}</p>
            <div className="mt-3 space-y-1 text-xs">
              <p><b>{L("Pemilik", "Landlord")}:</b> {sel?.ownerName}</p>
              <p><b>{L("Penyewa", "Tenant")}:</b> {sel?.tenantName}</p>
              <p><b>{L("Hartanah", "Property")}:</b> {sel?.propertyName}</p>
              <p><b>{L("Sewa", "Rent")}:</b> {fmtMYR(created.monthlyRent)} · <b>{L("Deposit", "Deposits")}:</b> {fmtMYR(created.securityDeposit)} + {fmtMYR(created.utilityDeposit)} · <b>{L("Pendahuluan", "Advance")}:</b> {fmtMYR(created.advanceRental)}</p>
              <p><b>{L("Tempoh", "Period")}:</b> {start} → {end} ({months})</p>
            </div>
            <div className="mt-3 space-y-2">
              {created.content.map((c) => (
                <div key={c.number}>
                  <p className="text-xs font-bold">{c.number}. {c.title}</p>
                  <p className="text-xs text-gray-700">{c.body}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={generatePdf} disabled={busy} className="btn-primary"><FileText size={15} /> {L("Jana & Muat Turun PDF", "Generate & Download PDF")}</button>
            <button onClick={saveDraft} disabled={busy} className="btn-outline"><Save size={15} /> {L("Simpan Draf", "Save Draft")}</button>
          </div>
          <p className="mt-3 text-xs text-gray-400">
            {L("Template ini adalah sampel — sila semak dengan keperluan undang-undang dan setem Malaysia yang berkenaan. Dokumen dijana untuk cetakan dan tandatangan fizikal.", "This template is a sample — review against applicable Malaysian legal and stamping requirements. Documents are generated for printing and physical signing.")}
          </p>
        </div>
      )}

      {step > 1 && (
        <button onClick={() => setStep(step - 1)} className="btn-outline">← {L("Kembali", "Back")}</button>
      )}
    </div>
  );
}
