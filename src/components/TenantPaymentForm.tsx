"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { fmtMYR } from "@/lib/i18n";

export default function TenantPaymentForm({
  lang, charges, instructions,
}: {
  lang: "bm" | "en";
  charges: { id: string; category: string; billingPeriod: string; amountDue: number; dueDate: string; status: string; paidSoFar: number }[];
  instructions: { bankName: string | null; accountHolderName: string | null; bankAccountNumber: string | null; duitnowQrStoragePath: string | null; paymentInstructions: string } | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const [chargeId, setChargeId] = useState("");
  const selected = charges.find((c) => c.id === chargeId);
  const suggested = selected ? Math.max(0, selected.amountDue - selected.paidSoFar) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(false);
    const res = await fetch("/api/rental-payments/submit", { method: "POST", body: new FormData(e.currentTarget as HTMLFormElement) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        MISSING_FIELDS: L("Sila lengkapkan semua medan.", "Please complete all fields."),
        INVALID_FILE_TYPE: L("Format fail tidak disokong (JPG/PNG/PDF).", "Unsupported file format (JPG/PNG/PDF)."),
        FILE_TOO_LARGE: L("Fail melebihi 5MB.", "File exceeds 5MB."),
        NOT_FOUND: L("Caj tidak dijumpai.", "Charge not found."),
      };
      setError(map[data.error] || L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again."));
      return;
    }
    setSuccess(true);
    (e.currentTarget as HTMLFormElement).reset();
    setChargeId("");
    setTimeout(() => router.refresh(), 800);
  }

  const CATEGORY_LABELS: Record<string, [string, string]> = {
    RENT: [L("Sewa bulanan", "Monthly rent"), L("Sewa bulanan", "Monthly rent")],
    ELECTRICITY: [L("Elektrik", "Electricity"), L("Elektrik", "Electricity")],
    WATER: [L("Air", "Water"), L("Air", "Water")],
    INTERNET: [L("Internet", "Internet"), L("Internet", "Internet")],
    MAINTENANCE: [L("Penyelenggaraan", "Maintenance"), L("Penyelenggaraan", "Maintenance")],
    DEPOSIT: [L("Deposit sewa", "Rental deposit"), L("Deposit sewa", "Rental deposit")],
    OTHER: [L("Lain-lain", "Other"), L("Lain-lain", "Other")],
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <form onSubmit={submit} className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Buat Bayaran", "Make Payment")}</h2>
        <p className="mt-1 text-sm text-gray-500">
          {L("Bayaran dibuat secara luaran (DuitNow/pindahan bank). Selepas itu, muat naik resit anda untuk pengesahan pemilik.", "Payments are made externally (DuitNow/bank transfer). Afterwards, upload your receipt for owner verification.")}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">{L("Pilih caj", "Select charge")}</label>
            <select name="rentalChargeId" value={chargeId} onChange={(e) => setChargeId(e.target.value)} className="input" required>
              <option value="">— {L("Pilih", "Select")} —</option>
              {charges.map((c) => (
                <option key={c.id} value={c.id}>
                  {(CATEGORY_LABELS[c.category] ? CATEGORY_LABELS[c.category][0] : c.category)} · {c.billingPeriod} · {fmtMYR(c.amountDue - c.paidSoFar)}
                </option>
              ))}
            </select>
          </div>
          {selected && (
            <div className="col-span-2 rounded-lg bg-[#E8F4EC] p-3 text-sm">
              <p><b>{L("Jumlah perlu dibayar", "Amount due")}:</b> {fmtMYR(suggested)}</p>
              <p><b>{L("Tarikh akhir", "Due date")}:</b> {new Date(selected.dueDate).toLocaleDateString(lang === "en" ? "en-MY" : "ms-MY")}</p>
            </div>
          )}
          <div><label className="label">{L("Jumlah bayaran (RM)", "Payment amount (RM)")} *</label><input name="amount" type="number" step="0.01" min="0.01" defaultValue={suggested || ""} required className="input" /></div>
          <div><label className="label">{L("Tarikh bayaran", "Payment date")} *</label><input name="paymentDate" type="date" defaultValue={new Date().toISOString().split("T")[0]} required className="input" /></div>
          <div>
            <label className="label">{L("Kaedah bayaran", "Payment method")} *</label>
            <select name="paymentMethod" className="input" required>
              <option value="DUITNOW">DuitNow QR</option>
              <option value="BANK_TRANSFER">{L("Pindahan Bank", "Bank Transfer")}</option>
              <option value="CASH">{L("Tunai", "Cash")}</option>
            </select>
          </div>
          <div><label className="label">{L("No. rujukan transaksi", "Transaction reference")}</label><input name="transactionReference" className="input" /></div>
          <div className="col-span-2">
            <label className="label">{L("Fail resit (JPG/PNG/PDF)", "Receipt file (JPG/PNG/PDF)")} *</label>
            <input name="receipt" type="file" accept=".jpg,.jpeg,.png,.pdf" required className="input" />
          </div>
          <div className="col-span-2"><label className="label">{L("Catatan", "Remarks")}</label><textarea name="remarks" rows={2} className="input" /></div>
        </div>

        {success && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{L("Bayaran telah dihantar untuk pengesahan pemilik.", "Payment submitted for owner verification.")}</p>}
        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="btn-primary mt-4">{busy ? "..." : L("Hantar Bayaran", "Submit Payment")}</button>
      </form>

      {instructions && (
        <div className="card p-6">
          <h2 className="font-bold text-[#123D32]">{L("Arahan Bayaran", "Payment Instructions")}</h2>
          {instructions.duitnowQrStoragePath && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium">DuitNow QR</p>
              <img src={`/api/files/duitnow-qr?path=${encodeURIComponent(instructions.duitnowQrStoragePath)}`} alt="DuitNow QR" className="h-44 w-44 rounded-lg border object-cover" />
            </div>
          )}
          {instructions.bankName && (
            <div className="mt-4 rounded-lg bg-gray-50 p-4 text-sm">
              <p><b>{L("Nama bank", "Bank name")}:</b> {instructions.bankName}</p>
              <p><b>{L("Nama pemegang akaun", "Account holder")}:</b> {instructions.accountHolderName}</p>
              <p><b>{L("Nombor akaun", "Account number")}:</b> <span className="font-mono">{instructions.bankAccountNumber}</span></p>
            </div>
          )}
          {instructions.paymentInstructions && (
            <p className="mt-3 whitespace-pre-line text-sm text-gray-600">{instructions.paymentInstructions}</p>
          )}
        </div>
      )}
    </div>
  );
}
