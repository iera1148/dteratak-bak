"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, Eye, Banknote } from "lucide-react";
import { fmtMYR, fmtDate } from "@/lib/i18n";

export default function RentalPaymentActions({
  lang, payment,
}: {
  lang: "bm" | "en";
  payment: {
    id: string; amount: number; paymentDate: string; paymentMethod: string; status: string;
    transactionReference: string | null; ownerRemarks: string | null; receiptStoragePath: string | null;
    tenantName: string; propertyName: string; chargeCategory: string | null; billingPeriod: string | null;
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [viewReceipt, setViewReceipt] = useState<string | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    await fetch("/api/rental-payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId: payment.id, action, remarks, ...extra }),
    });
    setBusy(false);
    setRemarks("");
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {payment.status === "SUBMITTED" && (
        <>
          <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={1} className="input !py-1.5 text-sm"
            placeholder={L("Catatan pengesahan / sebab penolakan", "Verification remarks / rejection reason")} />
          <div className="flex gap-2">
            <button disabled={busy} onClick={() => act("VERIFY")} className="btn-primary !py-1.5 text-sm"><Check size={14} /> {L("Sahkan", "Verify")}</button>
            <button disabled={busy} onClick={() => act("REJECT")} className="btn-danger"><X size={14} /> {L("Tolak", "Reject")}</button>
            <button disabled={busy} onClick={() => setCashOpen(!cashOpen)} className="btn-outline !py-1.5 text-sm"><Banknote size={14} /> {L("Rekod Tunai", "Record Cash")}</button>
          </div>
          {cashOpen && (
            <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act("VERIFY", { recordCash: true, cashAmount: f.get("cashAmount") }); }}
              className="flex gap-2">
              <input name="cashAmount" type="number" step="0.01" placeholder={L("Amaun tunai diterima", "Cash amount received")} className="input !py-1.5 text-sm" required />
              <button className="btn-primary !py-1.5 text-sm">{L("Rekod", "Record")}</button>
            </form>
          )}
        </>
      )}
      {payment.receiptStoragePath && (
        <button onClick={() => setViewReceipt(payment.receiptStoragePath)} className="btn-outline !py-1 text-xs"><Eye size={13} /> {L("Lihat Resit", "View Receipt")}</button>
      )}
      {payment.ownerRemarks && <p className="text-xs text-gray-400">{payment.ownerRemarks}</p>}

      {viewReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8" onClick={() => setViewReceipt(null)}>
          <div className="relative max-h-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <button className="absolute -top-8 right-0 text-white" onClick={() => setViewReceipt(null)}><X size={24} /></button>
            {viewReceipt.endsWith(".pdf") ? (
              <iframe src={`/api/files/rental-receipts?path=${encodeURIComponent(viewReceipt)}`} className="h-[80vh] w-[600px] rounded-lg bg-white" />
            ) : (
              <img src={`/api/files/rental-receipts?path=${encodeURIComponent(viewReceipt)}`} alt="Receipt" className="max-h-[80vh] rounded-lg" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
