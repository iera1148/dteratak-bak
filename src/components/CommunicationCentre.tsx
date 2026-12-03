"use client";

import { useState } from "react";
import { MessageCircle, Mail, Copy, History } from "lucide-react";
import { waChatUrl, mailtoUrl } from "@/lib/booking-messages";

export default function CommunicationCentre({
  bookingId,
  guestName,
  guestPhone,
  guestEmail,
  bookingStatus,
  history,
}: {
  bookingId: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  bookingStatus: string;
  history: { id: string; communicationType: string; communicationChannel: string; communicationStatus: string; recipient: string; createdAt: string }[];
}) {
  const [lang, setLang] = useState<"bm" | "en">("bm");
  const [remarks, setRemarks] = useState("");
  const [preview, setPreview] = useState<{ message: string; subject: string; type: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const BM = "bm" as const;

  const ACTIONS: { type: string; label: string }[] = [
    { type: "BOOKING_APPROVAL", label: "Hantar Kelulusan / Send Approval" },
    { type: "PAYMENT_LINK", label: "Hantar Pautan Bayaran / Send Payment Link" },
    { type: "PAYMENT_REMINDER", label: "Peringatan Bayaran / Payment Reminder" },
    { type: "RECEIPT_REJECTION", label: "Resit Ditolak / Receipt Rejection" },
    { type: "PAYMENT_VERIFICATION", label: "Bayaran Disahkan / Payment Verified" },
    { type: "BOOKING_CONFIRMATION", label: "Pengesahan Tempahan / Booking Confirmation" },
    { type: "BALANCE_REMINDER", label: "Peringatan Baki / Balance Reminder" },
    { type: "CHECKIN_INSTRUCTIONS", label: "Arahan Daftar Masuk / Check-in Instructions" },
    { type: "BOOKING_REJECTION", label: "Penolakan Tempahan / Booking Rejection" },
    { type: "CANCELLATION_UPDATE", label: "Kemas Kini Pembatalan / Cancellation Update" },
    { type: "REFUND_UPDATE", label: "Kemas Kini Bayaran Balik / Refund Update" },
    { type: "CUSTOM", label: "Mesej Sendiri / Custom Message" },
  ];

  async function compose(type: string) {
    setLoading(true);
    const res = await fetch("/api/bookings/manage/compose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, type, language: lang, remarks }),
    });
    const data = await res.json();
    setLoading(false);
    if (res.ok) {
      setPreview({ message: data.message, subject: data.subject, type });
    }
  }

  async function log(channel: string) {
    if (!preview) return;
    await fetch("/api/bookings/manage/compose", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, type: preview.type, channel, language: lang, status: channel === "WHATSAPP" ? "WHATSAPP_OPENED" : channel === "EMAIL" ? "EMAIL_DRAFT_OPENED" : "PREPARED" }),
    });
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-[#123D32]">Pusat Komunikasi / Communication Centre</h3>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setLang("bm")} className={`rounded-full px-3 py-1 ${lang === "bm" ? "bg-[#145C43] text-white" : "bg-gray-100 text-gray-600"}`}>BM</button>
          <button onClick={() => setLang("en")} className={`rounded-full px-3 py-1 ${lang === "en" ? "bg-[#145C43] text-white" : "bg-gray-100 text-gray-600"}`}>EN</button>
          <button onClick={() => setShowHistory(!showHistory)} className="btn-outline !py-1 !px-2 text-xs"><History size={13} /> Sejarah</button>
        </div>
      </div>

      <textarea
        value={remarks}
        onChange={(e) => setRemarks(e.target.value)}
        rows={2}
        className="input mt-3 text-sm"
        placeholder={lang === "en" ? "Optional custom notes included in the message…" : "Catatan tambahan (pilihan)…"}
      />

      <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {ACTIONS.map((a) => (
          <button key={a.type} onClick={() => compose(a.type)} disabled={loading}
            className="rounded-lg border border-gray-200 px-3 py-2 text-left text-sm text-gray-700 transition hover:border-[#145C43] hover:bg-[#E8F4EC]/50">
            {a.label}
          </button>
        ))}
      </div>

      {showHistory && (
        <div className="mt-4 rounded-lg border border-gray-100 bg-gray-50 p-3">
          <p className="mb-2 text-sm font-bold text-[#123D32]">Sejarah Komunikasi / Communication History</p>
          {history.length === 0 ? (
            <p className="text-xs text-gray-400">Tiada rekod.</p>
          ) : (
            <div className="space-y-1">
              {history.map((h) => (
                <p key={h.id} className="text-xs text-gray-600">
                  {new Date(h.createdAt).toLocaleString("ms-MY")} · {h.communicationType} · {h.communicationChannel} → {h.recipient} · {h.communicationStatus}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {preview && (
        <div className="mt-4 rounded-xl border-2 border-[#145C43]/30 bg-[#E8F4EC]/40 p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-[#123D32]">Pratonton / Preview — boleh edit</p>
            <button onClick={() => setPreview(null)} className="text-xs text-gray-400 hover:text-gray-600">Tutup</button>
          </div>
          <p className="mt-1 text-xs text-gray-500">Subjek / Subject: {preview.subject}</p>
          <textarea
            value={preview.message}
            onChange={(e) => setPreview({ ...preview, message: e.target.value })}
            rows={14}
            className="input mt-2 bg-white font-mono text-xs"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={waChatUrl(guestPhone, preview.message)}
              target="_blank" rel="noreferrer"
              onClick={() => log("WHATSAPP")}
              className="btn-primary !py-2 text-sm"
            >
              <MessageCircle size={15} /> WhatsApp → {guestPhone}
            </a>
            <a
              href={mailtoUrl(guestEmail, preview.subject, preview.message)}
              target="_blank" rel="noreferrer"
              onClick={() => log("EMAIL")}
              className="btn-outline !py-2 text-sm"
            >
              <Mail size={15} /> Emel → {guestEmail}
            </a>
            <button
              onClick={() => { navigator.clipboard.writeText(preview.message); log("COPY"); }}
              className="btn-outline !py-2 text-sm"
            >
              <Copy size={15} /> Salin / Copy
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-400">
            Mesej disediakan automatik — anda perlu tekan Hantar dalam WhatsApp / emel. Pautan menggunakan domain produksi.
          </p>
        </div>
      )}
    </div>
  );
}
