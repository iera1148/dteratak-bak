"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { fmtMYR, fmtDate } from "@/lib/i18n";

type Payment = {
  id: string;
  paymentMethod: string;
  paymentAmount: number;
  paymentDate: string;
  transactionReference: string | null;
  paymentStatus: string;
  verificationRemarks: string | null;
  receiptStoragePath: string | null;
};

export default function GuestReceiptUpload({
  bookingId, lang, verifiedAmount, balance, requiredDeposit, bookingStatus, payments, bt,
}: {
  bookingId: string;
  lang: "bm" | "en";
  verifiedAmount: number;
  balance: number;
  requiredDeposit: number;
  bookingStatus: string;
  payments: Payment[];
  bt: string;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [showCancel, setShowCancel] = useState(false);
  const [cancelMsg, setCancelMsg] = useState<string | null>(null);

  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const payable = ["APPROVED", "UNDER_REVIEW", "CONFIRMED"].includes(bookingStatus);
  const suggested = balance > 0 ? Math.min(balance, requiredDeposit > 0 && verifiedAmount === 0 ? requiredDeposit : balance) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    const formEl = e.currentTarget as HTMLFormElement;
    const form = new FormData(formEl);
    form.set("bookingId", bookingId);
    const res = await fetch("/api/bookings/guest", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again."));
      return;
    }
    setMessage(L("Bayaran telah dihantar untuk pengesahan pemilik.", "Payment submitted for owner verification."));
    formEl.reset();
    router.refresh(); // soft refresh of the server-rendered tracking data only
  }

  async function requestCancel(e: React.FormEvent) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    setLoading(true);
    const res = await fetch("/api/bookings/guest", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, cancellationReason: form.get("reason") }),
    });
    setLoading(false);
    setShowCancel(false);
    setCancelMsg(res.ok
      ? L("Permintaan pembatalan telah dihantar kepada pemilik.", "Cancellation request sent to the owner.")
      : L("Ralat berlaku.", "An error occurred."));
  }

  const payLabel = (m: string) =>
    m === "DUITNOW" ? L("DuitNow QR", "DuitNow QR") : m === "BANK_TRANSFER" ? L("Pindahan Bank", "Bank Transfer") : m === "CASH" ? L("Tunai", "Cash") : m;

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <h3 className="font-bold text-[#123D32]">{L("Ringkasan Bayaran", "Payment Summary")}</h3>
        <div className="mt-3 grid grid-cols-3 gap-3 text-center text-sm">
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-gray-500">{L("Disahkan", "Verified")}</p>
            <p className="font-bold text-[#145C43]">{fmtMYR(verifiedAmount)}</p>
          </div>
          <div className="rounded-lg bg-amber-50 p-3">
            <p className="text-gray-500">{L("Baki", "Balance")}</p>
            <p className="font-bold text-amber-700">{fmtMYR(balance)}</p>
          </div>
          <div className="rounded-lg bg-blue-50 p-3">
            <p className="text-gray-500">{L("Deposit", "Deposit")}</p>
            <p className="font-bold text-blue-700">{fmtMYR(requiredDeposit)}</p>
          </div>
        </div>
      </div>

      {payable && (
        <form onSubmit={submit} className="card p-5">
          <h3 className="font-bold text-[#123D32]">{L("Muat Naik Resit Bayaran", "Upload Payment Receipt")}</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="label">{L("Kaedah bayaran", "Payment method")}</label>
              <select name="paymentMethod" className="input" required>
                <option value="DUITNOW">DuitNow QR</option>
                <option value="BANK_TRANSFER">{L("Pindahan Bank", "Bank Transfer")}</option>
                <option value="CASH">{L("Tunai semasa ketibaan", "Cash upon arrival")}</option>
              </select>
            </div>
            <div>
              <label className="label">{L("Jumlah bayaran", "Payment amount")} (RM)</label>
              <input name="paymentAmount" type="number" step="0.01" min="0.01" defaultValue={suggested || ""} className="input" required />
            </div>
            <div>
              <label className="label">{L("Tarikh bayaran", "Payment date")}</label>
              <input name="paymentDate" type="date" defaultValue={new Date().toISOString().split("T")[0]} className="input" required />
            </div>
            <div>
              <label className="label">{L("No. rujukan transaksi", "Transaction reference")}</label>
              <input name="transactionReference" className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">{L("Fail resit (JPG/PNG/PDF)", "Receipt file (JPG/PNG/PDF)")}</label>
              <input name="receipt" type="file" accept=".jpg,.jpeg,.png,.pdf" className="input" required />
            </div>
            <div className="col-span-2">
              <label className="label">{L("Catatan", "Remarks")}</label>
              <textarea name="remarks" rows={2} className="input" />
            </div>
          </div>
          {message && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
          {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={loading} className="btn-primary mt-4 w-full">
            {loading ? "..." : L("Hantar Bayaran", "Submit Payment")}
          </button>
        </form>
      )}

      {payments.length > 0 && (
        <div className="card p-5">
          <h3 className="font-bold text-[#123D32]">{L("Sejarah Bayaran", "Payment History")}</h3>
          <div className="mt-3 space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 text-sm">
                <div>
                  <p className="font-medium">{payLabel(p.paymentMethod)} · {fmtMYR(p.paymentAmount)}</p>
                  <p className="text-xs text-gray-500">{fmtDate(p.paymentDate, lang)} {p.transactionReference ? `· ${p.transactionReference}` : ""}</p>
                  {p.paymentStatus === "REJECTED" && p.verificationRemarks && (
                    <p className="mt-1 text-xs text-red-600">{L("Sebab:", "Reason:")} {p.verificationRemarks}</p>
                  )}
                </div>
                <span className={`badge ${p.paymentStatus === "VERIFIED" ? "bg-emerald-100 text-emerald-800" : p.paymentStatus === "REJECTED" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-800"}`}>
                  {p.paymentStatus === "VERIFIED" ? L("Disahkan", "Verified") : p.paymentStatus === "REJECTED" ? L("Ditolak", "Rejected") : L("Dalam semakan", "Under review")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED"].includes(bookingStatus) && !showCancel && (
        <button onClick={() => setShowCancel(true)} className="btn-danger w-full">
          {L("Minta Pembatalan", "Request Cancellation")}
        </button>
      )}
      {showCancel && (
        <form onSubmit={requestCancel} className="card border border-red-200 p-5">
          <label className="label">{L("Sebab pembatalan", "Cancellation reason")}</label>
          <textarea name="reason" rows={2} className="input" required />
          <div className="mt-3 flex gap-2">
            <button type="submit" disabled={loading} className="btn-danger">{L("Hantar Permintaan", "Send Request")}</button>
            <button type="button" onClick={() => setShowCancel(false)} className="btn-outline">{L("Batal", "Cancel")}</button>
          </div>
        </form>
      )}
      {cancelMsg && <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700">{cancelMsg}</p>}
    </div>
  );
}
