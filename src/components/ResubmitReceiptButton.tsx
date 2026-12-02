"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { fmtMYR } from "@/lib/i18n";

export default function ResubmitReceiptButton({ lang, paymentId }: { lang: "bm" | "en"; paymentId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/rental-payments/submit", { method: "PUT", body: new FormData(e.currentTarget as HTMLFormElement) });
    setBusy(false);
    if (!res.ok) {
      setError(L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again."));
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return <button onClick={() => setOpen(true)} className="btn-outline !py-1 !px-2 text-xs"><Upload size={13} /> {L("Ganti Resit", "Replace Receipt")}</button>;
  }
  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3">
      <input type="hidden" name="paymentId" value={paymentId} />
      <input name="paymentDate" type="date" defaultValue={new Date().toISOString().split("T")[0]} className="input !py-1.5 text-sm" required />
      <input name="transactionReference" placeholder={L("No. rujukan", "Reference")} className="input !py-1.5 text-sm" />
      <input name="receipt" type="file" accept=".jpg,.jpeg,.png,.pdf" required className="input !py-1.5 text-sm" />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className="btn-primary !py-1.5 text-xs">{busy ? "..." : L("Hantar", "Submit")}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-outline !py-1.5 text-xs">{L("Batal", "Cancel")}</button>
      </div>
    </form>
  );
}
