"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Save, Wand2, ChevronDown, ChevronUp, RotateCcw, Plus, Trash2, Send } from "lucide-react";
import { defaultTemplate, formatDuration, type Clause } from "@/lib/agreement-template";
import { fmtMYR } from "@/lib/i18n";

export default function AgreementWizard({
  lang,
  tenancies,
}: {
  lang: "bm" | "en";
  tenancies: {
    id: string; label: string; propertyName: string; tenantName: string; tenantPhone: string; tenantEmail: string;
    monthlyRent: number; paymentDueDay: number; tenancyStart: string; tenancyEnd: string; roomOrUnit: string;
    ownerName: string; ownerPhone: string; ownerEmail: string;
  }[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; ref: string; content: Clause[]; monthlyRent: number; securityDeposit: number; utilityDeposit: number; advanceRental: number; terms: any; landlordAddress: string } | null>(null);
  const [docLang, setDocLang] = useState<"bm" | "en">(lang);
  const [expanded, setExpanded] = useState<number | null>(null);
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
  const totalInitial = (parseFloat(securityDeposit) || 0) + (parseFloat(utilityDeposit) || 0) + (parseFloat(advanceRental) || 0);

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
        action: "CREATE_DRAFT", tenancyId: sel.id, language: docLang, content, landlordAddress,
        monthlyRent: parseFloat(monthlyRent), securityDeposit: parseFloat(securityDeposit),
        utilityDeposit: parseFloat(utilityDeposit), advanceRental: parseFloat(advanceRental),
        dueDay: parseInt(dueDay) || sel.paymentDueDay, tenancyStartDate: start,
        tenancyEndDate: end || null, noticePeriodDays: parseInt(noticeDays) || 60,
        houseRules, additionalTerms,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(L("Ralat berlaku.", "An error occurred."));
    setCreated({
      id: data.agreement.id, ref: data.agreement.agreementReference, content,
      monthlyRent: data.agreement.monthlyRent, securityDeposit: data.agreement.securityDeposit,
      utilityDeposit: data.agreement.utilityDeposit, advanceRental: data.agreement.advanceRental,
      terms: JSON.parse(data.agreement.rentalTermsSnapshot), landlordAddress,
    });
    setStep(2);
    router.refresh();
  }

  function updateClause(i: number, field: "title" | "body", value: string) {
    if (!created) return;
    setCreated({ ...created, content: created.content.map((c, idx) => (idx === i ? { ...c, [field]: value } : c)) });
  }
  function removeClause(i: number) {
    if (!created) return;
    setCreated({ ...created, content: created.content.filter((_, idx) => idx !== i).map((c, idx) => ({ ...c, number: String(idx + 1) })) });
  }
  function addClause() {
    if (!created) return;
    setCreated({ ...created, content: [...created.content, { number: String(created.content.length + 1), title: L("Klausa Baharu", "New Clause"), body: "" }] });
    setExpanded(created.content.length);
  }
  function restoreDefault() {
    if (!created) return;
    setCreated({ ...created, content: defaultTemplate(docLang) });
    setExpanded(null);
  }

  async function persist() {
    await fetch(`/api/agreements/${created!.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_DRAFT", agreementContent: created!.content }),
    });
  }

  async function generatePdf() {
    setBusy(true);
    await persist();
    const res = await fetch(`/api/agreements/${created!.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "GENERATE_PDF" }),
    });
    setBusy(false);
    if (res.ok) {
      window.open(`/api/agreements/${created!.id}?kind=generated`, "_blank");
      router.refresh();
    } else setError(L("Ralat menjana PDF.", "PDF generation failed."));
  }

  async function publish() {
    setBusy(true);
    await persist();
    const res = await fetch(`/api/agreements/${created!.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "PUBLISH" }),
    });
    setBusy(false);
    if (res.ok) {
      alert(L("Perjanjian diterbitkan kepada penyewa.", "Agreement published to tenant."));
      router.refresh();
    } else setError(L("Jana PDF dahulu sebelum menerbitkan.", "Generate the PDF before publishing."));
  }

  return (
    <div className="space-y-5">
      {/* progress */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {[1, 2, 3, 4, 5].map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full font-bold ${step >= s ? "bg-[#145C43] text-white" : "bg-gray-200 text-gray-500"}`}>{s}</span>
            <span className={step >= s ? "font-semibold text-[#123D32]" : "text-gray-400"}>
              {[L("Penyewa", "Tenant"), L("Maklumat", "Details"), L("Sewa", "Rent"), L("Terma", "Terms"), L("Jana", "Generate")][i]}
            </span>
            {i < 4 && <span className="text-gray-300">→</span>}
          </div>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {/* Step 1 — tenant & language */}
      <div className={`card p-6 ${step !== 1 ? "hidden" : ""}`}>
        <h3 className="font-bold text-[#123D32]">{L("Langkah 1 — Pilih Penyewa dan Hartanah", "Step 1 — Select Tenant and Property")}</h3>
        <p className="mt-1 text-sm text-gray-500">{L("Template lalai: D'Teratak Bak – Perjanjian Penyewaan Kediaman Standard.", "Default template: D'Teratak Bak – Standard Residential Tenancy Agreement.")}</p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">{L("Penyewa berdaftar", "Registered tenant")} *</label>
            <select value={tenancyId} onChange={(e) => { setTenancyId(e.target.value); setTimeout(prefill, 0); }} className="input">
              <option value="">— {L("pilih", "select")} —</option>
              {tenancies.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">{L("Bahasa perjanjian", "Agreement language")}</label>
            <select value={docLang} onChange={(e) => setDocLang(e.target.value as "bm" | "en")} className="input">
              <option value="bm">Bahasa Melayu</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
        <button onClick={() => setStep(2)} disabled={!sel} className="btn-primary mt-4">{L("Seterusnya", "Next")} →</button>
      </div>

      {/* Step 2 — confirm details */}
      {sel && (
        <div className={`card p-6 ${step !== 2 ? "hidden" : ""}`}>
          <h3 className="font-bold text-[#123D32]">{L("Langkah 2 — Sahkan Maklumat Peribadi", "Step 2 — Confirm Personal Information")}</h3>
          <p className="mt-1 text-sm text-gray-500">{L("Maklumat dikeluarkan secara automatik. Lengkapkan yang tiada.", "Information is auto-populated. Complete anything missing.")}</p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-gray-50 p-4 text-sm">
              <p className="mb-1 font-bold text-[#123D32]">{L("Pemilik", "Landlord")}</p>
              <p>{sel.ownerName}</p>
              <p className="text-gray-500">{sel.ownerPhone} · {sel.ownerEmail}</p>
              <label className="label mt-3">{L("Alamat surat-menyurat", "Correspondence address")}</label>
              <input value={landlordAddress} onChange={(e) => setLandlordAddress(e.target.value)} className="input" />
            </div>
            <div className="rounded-lg bg-gray-50 p-4 text-sm">
              <p className="mb-1 font-bold text-[#123D32]">{L("Penyewa", "Tenant")}</p>
              <p>{sel.tenantName || "—"}</p>
              <p className="text-gray-500">{sel.tenantPhone} · {sel.tenantEmail}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-4 text-sm sm:col-span-2">
              <p className="mb-1 font-bold text-[#123D32]">{L("Hartanah", "Property")}</p>
              <p>{sel.propertyName}{sel.roomOrUnit ? ` — ${sel.roomOrUnit}` : ""}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => setStep(1)} className="btn-outline">← {L("Kembali", "Back")}</button>
            <button onClick={() => setStep(3)} className="btn-primary">{L("Seterusnya", "Next")} →</button>
          </div>
        </div>
      )}

      {/* Step 3 — rental details */}
      {sel && (
        <div className={`card p-6 ${step !== 3 ? "hidden" : ""}`}>
          <h3 className="font-bold text-[#123D32]">{L("Langkah 3 — Butiran Sewaan", "Step 3 — Rental Details")}</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="label">{L("Sewa bulanan (RM)", "Monthly rent (RM)")}</label><input type="number" step="0.01" value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Hari akhir bayaran (1–28)", "Payment due day (1–28)")}</label><input type="number" min={1} max={28} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Tarikh mula", "Start date")}</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Tarikh tamat", "End date")}</label><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Deposit sewa (RM)", "Rental deposit (RM)")}</label><input type="number" step="0.01" value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Deposit utiliti (RM)", "Utility deposit (RM)")}</label><input type="number" step="0.01" value={utilityDeposit} onChange={(e) => setUtilityDeposit(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Sewa pendahuluan (RM)", "Advance rental (RM)")}</label><input type="number" step="0.01" value={advanceRental} onChange={(e) => setAdvanceRental(e.target.value)} className="input" /></div>
            <div><label className="label">{L("Tempoh notis (hari)", "Notice period (days)")}</label><input type="number" value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} className="input" /></div>
            <div className="sm:col-span-2"><label className="label">{L("Caj lain yang dipersetujui (RM, pilihan)", "Other agreed charges (RM, optional)")}</label><input type="number" step="0.01" className="input" onChange={() => {}} /></div>
            <div className="sm:col-span-2"><label className="label">{L("Peraturan rumah (pilihan)", "House rules (optional)")}</label><textarea rows={2} value={houseRules} onChange={(e) => setHouseRules(e.target.value)} className="input" /></div>
            <div className="sm:col-span-2"><label className="label">{L("Terma tambahan (pilihan)", "Additional terms (optional)")}</label><textarea rows={2} value={additionalTerms} onChange={(e) => setAdditionalTerms(e.target.value)} className="input" /></div>
          </div>
          {start && end && (
            <div className="mt-4 rounded-lg bg-[#E8F4EC] p-4 text-sm">
              <p><b>{L("Tempoh sewaan", "Tenancy duration")}:</b> {months}</p>
              <p><b>{L("Jumlah bayaran awal", "Total initial payment")}:</b> {fmtMYR(totalInitial)}</p>
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <button onClick={() => setStep(2)} className="btn-outline">← {L("Kembali", "Back")}</button>
            <button onClick={createDraft} disabled={busy} className="btn-primary"><Wand2 size={15} /> {busy ? "..." : L("Cipta Draf", "Create Draft")}</button>
          </div>
        </div>
      )}

      {/* Step 4 — terms review (collapsed, per-clause edit) */}
      {created && (
        <div className={`card p-6 ${step !== 4 ? "hidden" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-[#123D32]">{L("Langkah 4 — Semak Terma dan Syarat", "Step 4 — Review Terms and Conditions")}</h3>
            <div className="flex gap-2">
              <button onClick={addClause} className="btn-outline !py-1.5 text-xs"><Plus size={13} /> {L("Tambah", "Add")}</button>
              <button onClick={restoreDefault} className="btn-outline !py-1.5 text-xs"><RotateCcw size={13} /> {L("Pulihkan Asal", "Restore Default")}</button>
            </div>
          </div>
          <p className="mt-1 text-xs text-gray-500">{L("No. Rujukan", "Reference")}: <b className="font-mono">{created.ref}</b> — {L("klausa standard sudah disediakan; klik untuk edit", "standard clauses are pre-filled; click to edit")}</p>
          <div className="mt-4 space-y-2">
            {created.content.map((c, i) => (
              <div key={i} className="rounded-lg border border-gray-100">
                <button onClick={() => setExpanded(expanded === i ? null : i)} className="flex w-full items-center justify-between px-4 py-2.5 text-left">
                  <span className="text-sm"><b className="text-[#145C43]">{c.number}.</b> {c.title}</span>
                  {expanded === i ? <ChevronUp size={15} className="text-gray-400" /> : <ChevronDown size={15} className="text-gray-400" />}
                </button>
                {expanded !== i && <p className="px-4 pb-3 text-xs text-gray-500 line-clamp-2">{c.body}</p>}
                {expanded === i && (
                  <div className="border-t border-gray-50 p-4">
                    <input value={c.title} onChange={(e) => updateClause(i, "title", e.target.value)} className="input text-sm font-semibold" />
                    <textarea value={c.body} onChange={(e) => updateClause(i, "body", e.target.value)} rows={4} className="input mt-2 text-sm" />
                    <button onClick={() => { removeClause(i); setExpanded(null); }} className="btn-danger mt-2 !py-1 text-xs"><Trash2 size={12} /> {L("Buang klausa", "Remove clause")}</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => setStep(3)} className="btn-outline">← {L("Kembali", "Back")}</button>
            <button onClick={async () => { await persist(); setStep(5); }} disabled={busy} className="btn-primary">{L("Seterusnya", "Next")} →</button>
          </div>
        </div>
      )}

      {/* Step 5 — preview & generate */}
      {created && (
        <div className={`card p-6 ${step !== 5 ? "hidden" : ""}`}>
          <h3 className="font-bold text-[#123D32]">{L("Langkah 5 — Pratonton dan Jana", "Step 5 — Preview and Generate")}</h3>
          <div className="mt-3 max-h-[460px] overflow-y-auto rounded-lg border bg-white p-6 text-sm">
            <p className="text-center text-base font-bold tracking-wide">{docLang === "bm" ? "SURAT PERJANJIAN PENYEWAAN RUMAH" : "RESIDENTIAL TENANCY AGREEMENT"}</p>
            <p className="mt-1 text-center text-xs text-gray-500">{created.ref}</p>
            <div className="mx-auto mt-4 max-w-md space-y-1 border border-gray-200 text-xs">
              <div className="flex border-b border-gray-100 px-3 py-1.5"><span className="w-40 font-semibold">{L("Nama Pemilik", "Landlord Name")}</span><span>{sel?.ownerName}</span></div>
              <div className="flex border-b border-gray-100 px-3 py-1.5"><span className="w-40 font-semibold">{L("Nama Penyewa", "Tenant Name")}</span><span>{sel?.tenantName}</span></div>
              <div className="flex border-b border-gray-100 px-3 py-1.5"><span className="w-40 font-semibold">{L("Alamat Hartanah", "Property Address")}</span><span>{sel?.propertyName}</span></div>
              <div className="flex border-b border-gray-100 px-3 py-1.5"><span className="w-40 font-semibold">{L("Tempoh Sewaan", "Tenancy Period")}</span><span>{start} → {end} ({months})</span></div>
              <div className="flex border-b border-gray-100 px-3 py-1.5"><span className="w-40 font-semibold">{L("Sewa Bulanan", "Monthly Rental")}</span><span>{fmtMYR(created.monthlyRent)}</span></div>
              <div className="flex px-3 py-1.5"><span className="w-40 font-semibold">{L("Jumlah Bayaran Awal", "Total Initial Payment")}</span><span>{fmtMYR(totalInitial)}</span></div>
            </div>
            <div className="mt-4 space-y-1.5">
              {created.content.slice(0, 3).map((c) => (
                <p key={c.number} className="text-xs text-gray-600"><b>{c.number}. {c.title}</b> — {c.body.slice(0, 90)}…</p>
              ))}
              <p className="text-xs text-gray-400">+ {created.content.length - 3} {L("klausa lagi", "more clauses")}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={generatePdf} disabled={busy} className="btn-primary"><FileText size={15} /> {L("Jana & Muat Turun PDF", "Generate & Download PDF")}</button>
            <button onClick={publish} disabled={busy} className="btn-gold"><Send size={15} /> {L("Terbitkan kepada Penyewa", "Publish to Tenant")}</button>
            <button onClick={async () => { await persist(); alert(L("Draf disimpan.", "Draft saved.")); }} disabled={busy} className="btn-outline"><Save size={15} /> {L("Simpan Draf", "Save Draft")}</button>
            <button onClick={() => setStep(3)} className="btn-outline">{L("Edit Butiran", "Edit Details")}</button>
          </div>
          <p className="mt-3 text-xs text-gray-400">
            {L("Template ini adalah dokumen sampel D'Teratak Bak — bukan nasihat undang-undang. Sila semak dengan keperluan undang-undang dan setem Malaysia yang berkenaan.", "This is a D'Teratak Bak sample template — not legal advice. Review against applicable Malaysian legal and stamping requirements.")}
          </p>
        </div>
      )}

      {step > 1 && step < 5 && (
        <button onClick={() => setStep(step - 1)} className="btn-outline sm:hidden">← {L("Kembali", "Back")}</button>
      )}
    </div>
  );
}
