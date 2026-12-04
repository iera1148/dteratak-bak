"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { PAYMENT_DEADLINE_OPTIONS, REVIEW_DEADLINE_OPTIONS } from "@/lib/malaysia";

export default function PaymentSettingsForm({
  lang, propertyId, setting, contact,
}: {
  lang: "bm" | "en";
  propertyId: string;
  setting: {
    bankName: string | null; accountHolderName: string | null; bankAccountNumber: string | null;
    duitnowQrStoragePath: string | null; acceptedPaymentMethods: string;
    paymentDeadlineHours: number; reviewDeadlineHours: number; balanceDueBeforeCheckin: boolean;
    paymentInstructions: string; cancellationPolicy: string; refundPolicy: string;
  } | null;
  contact: {
    hostDisplayName: string | null; phoneNumber: string | null; whatsappNumber: string | null;
    businessEmail: string | null; contactHours: string | null; publicContactEnabled: boolean;
  } | null;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrUploading, setQrUploading] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const s = setting;
  const c = contact;
  const methods = (s?.acceptedPaymentMethods || "DUITNOW,BANK_TRANSFER").split(",");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/properties/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId,
        contact: {
          hostDisplayName: form.get("hostDisplayName"), phoneNumber: form.get("phoneNumber"),
          whatsappNumber: form.get("whatsappNumber"), businessEmail: form.get("businessEmail"),
          contactHours: form.get("contactHours"), publicContactEnabled: form.get("publicContactEnabled") === "on",
        },
        payment: {
          bankName: form.get("bankName"), accountHolderName: form.get("accountHolderName"),
          bankAccountNumber: form.get("bankAccountNumber"),
          acceptedPaymentMethods: ["DUITNOW", "BANK_TRANSFER", "CASH"].filter((m) => form.get(`pm_${m}`) === "on").join(","),
          paymentDeadlineHours: form.get("paymentDeadlineHours"), reviewDeadlineHours: form.get("reviewDeadlineHours"),
          balanceDueBeforeCheckin: form.get("balanceDueBeforeCheckin") === "on",
          paymentInstructions: form.get("paymentInstructions"),
          cancellationPolicy: form.get("cancellationPolicy"), refundPolicy: form.get("refundPolicy"),
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setError(null);
      router.refresh();
    } else {
      setSaved(false);
      setError(data.error === "UNAUTHORIZED" ? L("Sesi tamat. Sila log masuk semula.", "Session expired.") : L("Simpan gagal. Sila cuba lagi.", "Save failed. Please try again."));
    }
  }

  async function uploadQr(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrUploading(true);
    const form = new FormData();
    form.set("propertyId", propertyId);
    form.set("file", file);
    await fetch("/api/properties/duitnow", { method: "POST", body: form });
    setQrUploading(false);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Maklumat Hubungan", "Contact Information")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div><label className="label">{L("Nama paparan tuan rumah", "Host display name")}</label><input name="hostDisplayName" defaultValue={c?.hostDisplayName || ""} className="input" /></div>
          <div><label className="label">{L("Nombor telefon", "Phone number")}</label><input name="phoneNumber" defaultValue={c?.phoneNumber || ""} className="input" /></div>
          <div><label className="label">WhatsApp {L("nombor", "number")}</label><input name="whatsappNumber" defaultValue={c?.whatsappNumber || ""} className="input" /></div>
          <div><label className="label">{L("Emel perniagaan", "Business email")}</label><input name="businessEmail" type="email" defaultValue={c?.businessEmail || ""} className="input" /></div>
          <div><label className="label">{L("Waktu hubungan", "Contact hours")}</label><input name="contactHours" defaultValue={c?.contactHours || ""} className="input" placeholder="9am - 9pm" /></div>
          <label className="mt-6 flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" name="publicContactEnabled" defaultChecked={c?.publicContactEnabled ?? true} />
            {L("Paparkan maklumat hubungan kepada awam", "Show contact information publicly")}
          </label>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">{L("Tetapan Bayaran", "Payment Settings")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div><label className="label">{L("Nama bank", "Bank name")}</label><input name="bankName" defaultValue={s?.bankName || ""} className="input" /></div>
          <div><label className="label">{L("Nama pemegang akaun", "Account holder name")}</label><input name="accountHolderName" defaultValue={s?.accountHolderName || ""} className="input" /></div>
          <div><label className="label">{L("Nombor akaun bank", "Bank account number")}</label><input name="bankAccountNumber" defaultValue={s?.bankAccountNumber || ""} className="input" /></div>
          <div className="col-span-2">
            <label className="label">{L("Kaedah bayaran diterima", "Accepted payment methods")}</label>
            <div className="flex flex-wrap gap-4 text-sm text-gray-700">
              <label className="flex items-center gap-2"><input type="checkbox" name="pm_DUITNOW" defaultChecked={methods.includes("DUITNOW")} /> DuitNow QR</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="pm_BANK_TRANSFER" defaultChecked={methods.includes("BANK_TRANSFER")} /> {L("Pindahan Bank", "Bank Transfer")}</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="pm_CASH" defaultChecked={methods.includes("CASH")} /> {L("Tunai semasa ketibaan", "Cash upon arrival")}</label>
            </div>
          </div>
          <div>
            <label className="label">{L("Tempoh akhir bayaran", "Payment deadline")}</label>
            <select name="paymentDeadlineHours" defaultValue={s?.paymentDeadlineHours ?? 24} className="input">
              {PAYMENT_DEADLINE_OPTIONS.map((h) => <option key={h} value={h}>{h} {L("jam", h === 1 ? "hour" : "hours")}</option>)}
              {![1,2,3,6,12,24,48,72].includes(s?.paymentDeadlineHours ?? 24) && <option value={s?.paymentDeadlineHours}>{s?.paymentDeadlineHours} {L("jam (sedia ada)", "hours (current)")}</option>}
            </select>
          </div>
          <div>
            <label className="label">{L("Tempoh semakan resit", "Receipt review period")}</label>
            <select name="reviewDeadlineHours" defaultValue={s?.reviewDeadlineHours ?? 48} className="input">
              {REVIEW_DEADLINE_OPTIONS.map((h) => <option key={h} value={h}>{h} {L("jam", h === 1 ? "hour" : "hours")}</option>)}
              {![1,3,6,12,24,48,72].includes(s?.reviewDeadlineHours ?? 48) && <option value={s?.reviewDeadlineHours}>{s?.reviewDeadlineHours} {L("jam (sedia ada)", "hours (current)")}</option>}
            </select>
          </div>
          <label className="mt-2 col-span-2 flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" name="balanceDueBeforeCheckin" defaultChecked={s?.balanceDueBeforeCheckin ?? true} />
            {L("Baki bayaran mesti dijelaskan sebelum daftar masuk", "Remaining balance must be settled before check-in")}
          </label>
          <div className="col-span-2"><label className="label">{L("Arahan bayaran", "Payment instructions")}</label><textarea name="paymentInstructions" rows={3} defaultValue={s?.paymentInstructions || ""} className="input" /></div>
          <div className="col-span-2 sm:col-span-1"><label className="label">{L("Polisi pembatalan", "Cancellation policy")}</label><textarea name="cancellationPolicy" rows={3} defaultValue={s?.cancellationPolicy || ""} className="input" /></div>
          <div className="col-span-2 sm:col-span-1"><label className="label">{L("Polisi bayaran balik", "Refund policy")}</label><textarea name="refundPolicy" rows={3} defaultValue={s?.refundPolicy || ""} className="input" /></div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-bold text-[#123D32]">DuitNow QR</h2>
        <div className="mt-3 flex items-center gap-6">
          {s?.duitnowQrStoragePath && (
            <img src={`/api/files/duitnow-qr?path=${encodeURIComponent(s.duitnowQrStoragePath)}`} alt="DuitNow QR" className="h-32 w-32 rounded-lg border object-cover" />
          )}
          <div>
            <label className="btn-outline cursor-pointer">
              <Upload size={15} /> {qrUploading ? "..." : L("Muat naik QR", "Upload QR")}
              <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={uploadQr} disabled={qrUploading} />
            </label>
            <p className="mt-2 text-xs text-gray-400">{L("Imej QR DuitNow sebenar anda (JPG/PNG, maks 5MB).", "Your actual DuitNow QR image (JPG/PNG, max 5MB).")}</p>
          </div>
        </div>
      </div>

      {saved && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{L("Tetapan pembayaran berjaya dikemas kini.", "Payment settings updated successfully.")}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={saving} className="btn-primary">{saving ? "..." : L("Simpan Perubahan", "Save Changes")}</button>
    </form>
  );
}
