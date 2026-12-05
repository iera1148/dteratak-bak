"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Mail, Copy, Share2, FileDown, X, Check, Link as LinkIcon, KeyRound } from "lucide-react";
import { waLink } from "@/lib/utils";
import { buildInvitationMessage } from "@/lib/malaysia";

export default function InvitationSuccessCard({
  lang,
  result,
  ownerInfo,
  onClose,
}: {
  lang: "bm" | "en";
  result: {
    pin: string; expiresAt: string; propertyName: string; propertyAddress: string;
    tenantName: string; tenantPhone: string; tenantEmail: string; invitationId: string;
  };
  ownerInfo?: { name: string; phone: string };
  onClose: () => void;
}) {
  const [msgLang, setMsgLang] = useState<"bm" | "en">(lang);
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [msgDraft, setMsgDraft] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const registrationUrl = typeof window !== "undefined" ? `${window.location.origin}/register/tenant` : `${process.env.NEXT_PUBLIC_APP_URL || "https://dteratak-bak.vercel.app"}/register/tenant`;

  const defaultMessage = useMemo(
    () =>
      buildInvitationMessage({
        lang: msgLang,
        tenantName: result.tenantName || L("Penyewa", "Tenant"),
        propertyName: result.propertyName,
        propertyAddress: result.propertyAddress,
        pin: result.pin,
        expiresAt: new Date(result.expiresAt),
        registrationUrl,
        ownerName: ownerInfo?.name,
        ownerPhone: ownerInfo?.phone,
        businessName: "D'Teratak Bak",
      }),
    [msgLang, result, registrationUrl, ownerInfo, L]
  );

  const message = msgDraft ?? defaultMessage;

  useEffect(() => { setMounted(true); return () => setMounted(false); }, []);
  // reset editable draft when language changes
  useEffect(() => { setMsgDraft(null); setShowEditor(false); }, [msgLang]);

  function logActivity(activity: string, channel: string) {
    fetch("/api/invitations/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invitationId: result.invitationId, activity, channel }),
    }).catch(() => {});
  }

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  }

  async function share() {
    if (typeof navigator !== "undefined" && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: `D'Teratak Bak — ${result.propertyName}`,
          text: message,
        });
        return;
      } catch { /* user cancelled or unsupported */ }
    }
    copy(message, "share"); // clipboard fallback
  }

  async function downloadPdf() {
    const res = await fetch(`/api/invitations/${result.invitationId}/pdf?lang=${msgLang}&pin=${encodeURIComponent(result.pin)}`);
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DTeratakBak_Tenant_Invitation_${result.invitationId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  if (!mounted) return null;

  const waUrl = result.tenantPhone ? waLink(result.tenantPhone, message) : null;
  const mailUrl = result.tenantEmail
    ? `mailto:${result.tenantEmail}?subject=${encodeURIComponent(
        msgLang === "en"
          ? `Tenant Registration Invitation – D'Teratak Bak | ${result.propertyName}`
          : `Jemputan Pendaftaran Penyewa – D'Teratak Bak | ${result.propertyName}`
      )}&body=${encodeURIComponent(message)}`
    : null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/40 p-4 py-8">
      <div className="w-full max-w-2xl rounded-2xl border-2 border-[#C5A46D] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-[#123D32]">{L("Jemputan Penyewa Dijana", "Tenant Invitation Generated")}</h3>
            <p className="text-sm text-gray-500">
              {result.tenantName} · {result.propertyName} · <span className="badge bg-emerald-100 text-emerald-800">{L("Aktif", "Active")}</span>
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label={L("Tutup", "Close")}><X size={22} /></button>
        </div>

        {/* PIN prominent */}
        <div className="mt-5 rounded-xl bg-[#E8F4EC] p-5 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-medium text-gray-600"><KeyRound size={15} /> {L("PIN Jemputan", "Invitation PIN")}</p>
          <p className="mt-2 font-mono text-4xl font-bold tracking-[0.35em] text-[#123D32]">{result.pin}</p>
          <p className="mt-2 text-xs text-gray-500">{L("Luput", "Expires")}: {new Date(result.expiresAt).toLocaleString(lang === "en" ? "en-MY" : "ms-MY", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur" })}</p>
          <p className="mt-1 text-xs text-gray-400">{L("Pautan pendaftaran", "Registration link")}: <span className="break-all font-mono">{registrationUrl}</span></p>
        </div>

        {/* Primary actions */}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {waUrl ? (
            <a href={waUrl} target="_blank" rel="noreferrer" onClick={() => logActivity("WHATSAPP_OPENED", "WHATSAPP")} className="btn-primary">
              <MessageCircle size={15} /> {L("Hantar melalui WhatsApp", "Send via WhatsApp")}
            </a>
          ) : (
            <span className="badge bg-gray-100 text-gray-500">{L("Masukkan nombor telefon untuk WhatsApp", "Enter a phone number to enable WhatsApp")}</span>
          )}
          {mailUrl ? (
            <a href={mailUrl} target="_blank" rel="noreferrer" onClick={() => logActivity("EMAIL_DRAFT_OPENED", "EMAIL")} className="btn-outline">
              <Mail size={15} /> {L("Hantar melalui E-mel", "Send via Email")}
            </a>
          ) : (
            <span className="badge bg-gray-100 text-gray-500">{L("Masukkan emel untuk E-mel", "Enter an email to enable Email")}</span>
          )}
          <button onClick={() => { logActivity("SHARED", "SHARE"); share(); }} className="btn-outline"><Share2 size={15} /> {L("Kongsi Jemputan", "Share Invitation")}</button>
        </div>

        {/* Secondary actions */}
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button onClick={() => { copy(message, "msg"); logActivity("COPIED", "COPY"); }} className="btn-outline !py-1.5 text-xs">
            <Copy size={13} /> {copied === "msg" ? L("Mesej disalin!", "Message copied!") : L("Salin Mesej Jemputan", "Copy Invitation Message")}
          </button>
          <button onClick={() => copy(result.pin, "pin")} className="btn-outline !py-1.5 text-xs">
            {copied === "pin" ? <Check size={13} className="text-emerald-600" /> : <KeyRound size={13} />} {copied === "pin" ? L("PIN jemputan berjaya disalin.", "Invitation PIN copied successfully.") : L("Salin PIN", "Copy PIN")}
          </button>
          <button onClick={() => { copy(registrationUrl, "link"); logActivity("REGISTRATION_LINK_COPIED", "COPY"); }} className="btn-outline !py-1.5 text-xs">
            <LinkIcon size={13} /> {copied === "link" ? L("Pautan disalin!", "Link copied!") : L("Salin Pautan Pendaftaran", "Copy Registration Link")}
          </button>
          <button onClick={downloadPdf} className="btn-outline !py-1.5 text-xs">
            <FileDown size={13} /> {L("Muat Turun Jemputan PDF", "Download Invitation PDF")}
          </button>
        </div>

        {/* Editable message */}
        <div className="mt-5 rounded-xl border border-gray-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#123D32]">{L("Mesej Jemputan", "Invitation Message")}</p>
            <div className="flex items-center gap-2 text-xs">
              <button onClick={() => setMsgLang("bm")} className={`rounded-full px-3 py-1 ${msgLang === "bm" ? "bg-[#145C43] text-white" : "bg-gray-100 text-gray-600"}`}>BM</button>
              <button onClick={() => setMsgLang("en")} className={`rounded-full px-3 py-1 ${msgLang === "en" ? "bg-[#145C43] text-white" : "bg-gray-100 text-gray-600"}`}>EN</button>
              <button onClick={() => setShowEditor(!showEditor)} className="btn-outline !py-1 text-xs">{showEditor ? L("Pratonton", "Preview") : L("Edit Mesej", "Edit Message")}</button>
              {msgDraft && <button onClick={() => setMsgDraft(null)} className="btn-outline !py-1 text-xs">{L("Pulihkan Asal", "Reset to Default")}</button>}
            </div>
          </div>
          {showEditor ? (
            <textarea value={message} onChange={(e) => setMsgDraft(e.target.value)} rows={16} className="input mt-3 bg-white font-mono text-xs" />
          ) : (
            <pre className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-sans text-xs text-gray-700">{message}</pre>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          {L(
            "Mesej disediakan automatik — anda perlu tekan Hantar dalam WhatsApp / emel. PIN hanya dipaparkan sekali di atas; mesej mengandungi PIN supaya boleh dikongsi.",
            "The message is prepared automatically — press Send in WhatsApp / email yourself. The PIN is shown only once above; messages include the PIN so the invitation can be shared."
          )}
        </p>
        <div className="mt-4 text-center">
          <button onClick={onClose} className="btn-primary">{L("Tutup", "Close")}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
