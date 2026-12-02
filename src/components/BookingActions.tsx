"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Phone, FileDown, Eye, X } from "lucide-react";
import { fmtMYR, fmtDate, fmtDateTime } from "@/lib/i18n";
import { waLink, appUrl } from "@/lib/utils";

export default function BookingActions({
  lang, booking,
}: {
  lang: "bm" | "en";
  booking: {
    id: string; bookingReference: string; guestName: string; guestEmail: string; guestPhone: string;
    bookingStatus: string; checkInDate: string; checkOutDate: string; totalAmount: number;
    requiredDeposit: number; propertyName: string; paymentDeadline: string | null;
    checkInInstructions: string;
    payments: { id: string; paymentMethod: string; paymentAmount: number; paymentStatus: string; verificationRemarks: string | null; receiptStoragePath: string | null; paymentDate: string; transactionReference: string | null }[];
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [viewReceipt, setViewReceipt] = useState<string | null>(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    await fetch("/api/bookings/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id, action, remarks, ...extra }),
    });
    setBusy(false);
    setRemarks("");
    router.refresh();
  }

  async function payAct(paymentId: string, action: string) {
    setBusy(true);
    await fetch("/api/bookings/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id, paymentId, action, remarks }),
    });
    setBusy(false);
    setRemarks("");
    router.refresh();
  }

  const waBase = `Salam sejahtera ${booking.guestName}!`;
  const waTemplates: Record<string, string> = {
    APPROVED: `${waBase}\n\nPermohonan tempahan anda untuk ${booking.propertyName} telah diluluskan.\n\nNo. Tempahan: ${booking.bookingReference}\nTarikh Daftar Masuk: ${fmtDate(booking.checkInDate, lang)}\nTarikh Daftar Keluar: ${fmtDate(booking.checkOutDate, lang)}\nJumlah Tempahan: ${fmtMYR(booking.totalAmount)}\n\nSila lengkapkan bayaran dan semak tempahan anda melalui pautan berikut:\n${appUrl()}/track/${booking.bookingReference}\n\nTerima kasih kerana memilih D'Teratak Bak.`,
    CONFIRMED: `Terima kasih kerana memilih D'Teratak Bak!\n\nBayaran anda telah disahkan dan tempahan anda kini disahkan.\n\nNo. Tempahan: ${booking.bookingReference}\nPenginapan: ${booking.propertyName}\nTarikh Daftar Masuk: ${fmtDate(booking.checkInDate, lang)}\nTarikh Daftar Keluar: ${fmtDate(booking.checkOutDate, lang)}\n\nKami menantikan kedatangan anda!`,
    PENDING: `${waBase}\n\nPermohonan tempahan anda (${booking.bookingReference}) untuk ${booking.propertyName} telah diterima dan sedang disemak.`,
    REJECTED: `${waBase}\n\nMohon maaf, permohonan tempahan ${booking.bookingReference} tidak dapat diluluskan.${remarks ? `\nSebab: ${remarks}` : ""}`,
    REMINDER: `${waBase}\n\nPeringatan: bayaran untuk tempahan ${booking.bookingReference} (${fmtMYR(booking.requiredDeposit || booking.totalAmount)}) perlu dibuat sebelum ${booking.paymentDeadline ? fmtDateTime(booking.paymentDeadline, lang) : "-"}.`,
  };
  const waTemplateKeys = booking.bookingStatus === "PENDING" ? ["PENDING", "APPROVED", "REJECTED"] :
    ["APPROVED", "UNDER_REVIEW"].includes(booking.bookingStatus) ? ["APPROVED", "REMINDER", "CONFIRMED"] : ["CONFIRMED", "REMINDER"];

  const statusLabel = (s: string) =>
    s === "VERIFIED" ? L("Disahkan", "Verified") : s === "REJECTED" ? L("Ditolak", "Rejected") : s === "SUBMITTED" ? L("Dihantar", "Submitted") : s;

  const methodLabel = (m: string) => m === "DUITNOW" ? "DuitNow QR" : m === "BANK_TRANSFER" ? L("Pindahan Bank", "Bank Transfer") : m === "CASH" ? L("Tunai", "Cash") : m;

  return (
    <div className="space-y-3">
      {/* pending actions */}
      {booking.bookingStatus === "PENDING" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={1} className="input !py-1.5 text-sm" placeholder={L("Catatan (untuk penolakan)", "Remarks (for rejection)")} />
          <div className="mt-2 flex gap-2">
            <button disabled={busy} onClick={() => act("APPROVE")} className="btn-primary !py-1.5 text-sm">{L("Luluskan", "Approve")}</button>
            <button disabled={busy} onClick={() => act("REJECT")} className="btn-danger">{L("Tolak", "Reject")}</button>
          </div>
        </div>
      )}

      {["CONFIRMED"].includes(booking.bookingStatus) && (
        <div className="flex gap-2">
          <button disabled={busy} onClick={() => act("CHECK_IN")} className="btn-primary !py-1.5 text-sm">{L("Daftar Masuk", "Check In")}</button>
          <button disabled={busy} onClick={() => act("SAVE_CHECKIN_INSTRUCTIONS")} className="btn-outline !py-1.5 text-sm">{L("Simpan Arahan", "Save Instructions")}</button>
        </div>
      )}
      {booking.bookingStatus === "CHECKED_IN" && (
        <button disabled={busy} onClick={() => act("CHECK_OUT")} className="btn-primary !py-1.5 text-sm">{L("Daftar Keluar", "Check Out")}</button>
      )}
      {booking.bookingStatus === "CHECKED_OUT" && (
        <button disabled={busy} onClick={() => act("COMPLETE")} className="btn-primary !py-1.5 text-sm">{L("Selesaikan", "Complete")}</button>
      )}
      {["APPROVED", "UNDER_REVIEW", "CONFIRMED"].includes(booking.bookingStatus) && (
        <button disabled={busy} onClick={() => act("CANCEL")} className="btn-danger">{L("Batalkan Tempahan", "Cancel Booking")}</button>
      )}

      {/* contact */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setMsgOpen(!msgOpen)} className="btn-outline !py-1.5 text-sm"><MessageCircle size={14} /> WhatsApp</button>
        <a href={`tel:${booking.guestPhone}`} className="btn-outline !py-1.5 text-sm"><Phone size={14} /> {booking.guestPhone}</a>
        <a href={`mailto:${booking.guestEmail}`} className="btn-outline !py-1.5 text-sm">{L("Emel", "Email")}</a>
      </div>
      {msgOpen && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
          <div className="flex flex-wrap gap-2">
            {waTemplateKeys.map((k) => (
              <a key={k} target="_blank" rel="noreferrer"
                href={waLink(booking.guestPhone, waTemplates[k] + (remarks ? `\n\n${remarks}` : ""))}
                className="badge bg-[#145C43] text-white cursor-pointer">
                {k === "APPROVED" ? L("Kelulusan", "Approval") : k === "CONFIRMED" ? L("Pengesahan", "Confirmation") :
                 k === "REJECTED" ? L("Penolakan", "Rejection") : k === "REMINDER" ? L("Peringatan", "Reminder") : L("Respons", "Response")}
              </a>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-400">{L("Mesej disediakan — anda perlu tekan Hantar dalam WhatsApp.", "Message prepared — you must press Send in WhatsApp.")}</p>
        </div>
      )}

      {/* payments */}
      {booking.payments.length > 0 && (
        <div className="rounded-lg border border-gray-200 p-3">
          <p className="mb-2 text-sm font-bold text-[#123D32]">{L("Resit Bayaran", "Payment Receipts")}</p>
          <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={1} className="input !py-1.5 text-sm mb-2" placeholder={L("Catatan pengesahan / sebab penolakan", "Verification remarks / rejection reason")} />
          <div className="space-y-2">
            {booking.payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded bg-gray-50 p-2 text-sm">
                <div>
                  <p className="font-medium">{methodLabel(p.paymentMethod)} · {fmtMYR(p.paymentAmount)}</p>
                  <p className="text-xs text-gray-500">{fmtDate(p.paymentDate, lang)}{p.transactionReference ? ` · ${p.transactionReference}` : ""} · <span className={`font-semibold ${p.paymentStatus === "VERIFIED" ? "text-emerald-600" : p.paymentStatus === "REJECTED" ? "text-red-600" : "text-blue-600"}`}>{statusLabel(p.paymentStatus)}</span></p>
                  {p.verificationRemarks && <p className="text-xs text-gray-400">{p.verificationRemarks}</p>}
                </div>
                <div className="flex gap-1">
                  {p.receiptStoragePath && (
                    <button onClick={() => setViewReceipt(p.receiptStoragePath)} className="btn-outline !px-2 !py-1 text-xs"><Eye size={13} /> {L("Resit", "Receipt")}</button>
                  )}
                  {p.paymentStatus !== "VERIFIED" && (
                    <>
                      <button disabled={busy} onClick={() => payAct(p.id, "VERIFY_PAYMENT")} className="btn-primary !px-2 !py-1 text-xs">{L("Sahkan", "Verify")}</button>
                      <button disabled={busy} onClick={() => payAct(p.id, "REJECT_PAYMENT")} className="btn-danger !px-2 !py-1 text-xs">{L("Tolak", "Reject")}</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8" onClick={() => setViewReceipt(null)}>
          <div className="relative max-h-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <button className="absolute -top-8 right-0 text-white" onClick={() => setViewReceipt(null)}><X size={24} /></button>
            {viewReceipt.endsWith(".pdf") ? (
              <iframe src={`/api/files/homestay-receipts?path=${encodeURIComponent(viewReceipt)}`} className="h-[80vh] w-[600px] rounded-lg bg-white" />
            ) : (
              <img src={`/api/files/homestay-receipts?path=${encodeURIComponent(viewReceipt)}`} alt="Receipt" className="max-h-[80vh] rounded-lg" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
