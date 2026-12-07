"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileDown, Send, Upload, History } from "lucide-react";

import { MessageCircle, Mail, Trash2 } from "lucide-react";
import { waLink } from "@/lib/utils";

export default function AgreementActions({
  lang, agreement, tenantName, tenantPhone, tenantEmail, propertyName, tenancyStart, tenancyEnd,
}: {
  lang: "bm" | "en";
  agreement: {
    id: string; reference: string; status: string; hasGenerated: boolean; hasSigned: boolean; acknowledged?: boolean;
    versions: { versionNumber: number; createdAt: string; path: string | null }[];
  };
  tenantName?: string;
  tenantPhone?: string;
  tenantEmail?: string;
  propertyName?: string;
  tenancyStart?: string;
  tenancyEnd?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const PROTECTED = ["SIGNED_ACTIVE"];
  async function del() {
    setBusy(true);
    setDelError(null);
    const res = await fetch(`/api/agreements/${agreement.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setDelError(
        data.error === "PROTECTED_AGREEMENT"
          ? L("Surat perjanjian ini telah dipersetujui atau ditandatangani. Sila gunakan fungsi arkib atau penamatan perjanjian.", "This agreement has already been accepted or signed. Please use the archive or termination function.")
          : L("Surat perjanjian gagal dipadam. Sila cuba lagi.", "Failed to delete tenancy agreement. Please try again.")
      );
      return;
    }
    setConfirmDelete(false);
    router.refresh();
  }

  async function act(action: string) {
    setBusy(true);
    await fetch(`/api/agreements/${agreement.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {agreement.hasGenerated && (
          <a href={`/api/agreements/${agreement.id}?kind=generated`} target="_blank" className="btn-outline !py-1 !px-2 text-xs">
            <FileDown size={13} /> PDF
          </a>
        )}
        {agreement.hasGenerated && tenantPhone && (
          <a target="_blank" rel="noreferrer"
            href={waLink(tenantPhone, lang === "en"
              ? `Hello ${tenantName},

The Tenancy Agreement for ${propertyName} has been prepared for your review.

Agreement No: ${agreement.reference}
Tenancy Period: ${tenancyStart || ""} to ${tenancyEnd || ""}

Please log in to the D'Teratak Bak Tenant Portal to review and download your agreement.

Please contact management if you have any questions before signing.

Thank you.
D'Teratak Bak`
              : `Assalamualaikum dan salam sejahtera, ${tenantName}.

Surat Perjanjian Sewa Rumah bagi ${propertyName} telah disediakan untuk semakan anda.

No. Perjanjian: ${agreement.reference}
Tempoh Sewaan: ${tenancyStart || ""} hingga ${tenancyEnd || ""}

Sila log masuk ke Portal Penyewa D'Teratak Bak untuk menyemak dan memuat turun surat perjanjian anda.

Sila hubungi pihak pengurusan sekiranya terdapat sebarang pertanyaan sebelum perjanjian ditandatangani.

Terima kasih.
D'Teratak Bak`)}
            className="btn-outline !py-1 !px-2 text-xs"><MessageCircle size={13} /> WhatsApp</a>
        )}
        {agreement.hasGenerated && tenantEmail && (
          <a target="_blank" rel="noreferrer"
            href={`mailto:${tenantEmail}?subject=${encodeURIComponent(lang === "en" ? `Tenancy Agreement – D'Teratak Bak | ${propertyName}` : `Perjanjian Sewaan – D'Teratak Bak | ${propertyName}`)}&body=${encodeURIComponent(lang === "en" ? `Hello ${tenantName},

Your tenancy agreement (${agreement.reference}) for ${propertyName} is ready. Please log in to the Tenant Portal to view and download it.` : `Salam sejahtera ${tenantName},

Perjanjian sewaan anda (${agreement.reference}) bagi ${propertyName} telah sedia. Sila log masuk ke Portal Penyewa untuk melihat dan memuat turun.`)}`}
            className="btn-outline !py-1 !px-2 text-xs"><Mail size={13} /> Email</a>
        )}
        {agreement.hasSigned && (
          <a href={`/api/agreements/${agreement.id}?kind=signed`} target="_blank" className="btn-outline !py-1 !px-2 text-xs">
            <FileDown size={13} /> {L("Bertandatangan", "Signed")}
          </a>
        )}
        {["DRAFT", "GENERATED"].includes(agreement.status) && (
          <>
            <button disabled={busy} onClick={() => act("GENERATE_PDF")} className="btn-outline !py-1 !px-2 text-xs">{L("Jana PDF", "Generate PDF")}</button>
            <button disabled={busy} onClick={() => act("PUBLISH")} className="btn-primary !py-1 !px-2 text-xs"><Send size={13} /> {L("Terbitkan", "Publish")}</button>
          </>
        )}
        {["AWAITING_SIGNATURE", "SIGNED_ACTIVE"].includes(agreement.status) && (
          <button disabled={busy} onClick={() => setShowUpload(!showUpload)} className="btn-outline !py-1 !px-2 text-xs"><Upload size={13} /> {L("Salinan Bertandatangan", "Signed Copy")}</button>
        )}
        {!PROTECTED.includes(agreement.status) && !agreement.acknowledged && (
          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmDelete(true); }} title={L("Padam perjanjian ini", "Delete this agreement")} className="btn-danger !py-1 !px-2 text-xs">
            <Trash2 size={13} /> {L("Padam", "Delete")}
          </button>
        )}
        {!["ARCHIVED"].includes(agreement.status) && (
          <button disabled={busy} onClick={async () => {
            if (confirm(L("Arkibkan perjanjian ini?", "Archive this agreement?"))) {
              setBusy(true);
              await fetch(`/api/agreements/${agreement.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "SET_STATUS", status: "ARCHIVED" }),
              });
              setBusy(false);
              router.refresh();
            }
          }} className="btn-danger !py-1 !px-2 text-xs">{L("Arkib", "Archive")}</button>
        )}
        {["SIGNED_ACTIVE", "EXPIRED", "AWAITING_SIGNATURE"].includes(agreement.status) && (
          <button disabled={busy} onClick={async () => {
            setBusy(true);
            const res = await fetch("/api/agreements", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "RENEW", agreementId: agreement.id }),
            });
            setBusy(false);
            if (res.ok) router.refresh();
          }} className="btn-outline !py-1 !px-2 text-xs">{L("Perbaharui", "Renew")}</button>
        )}
        <button disabled={busy} onClick={() => setShowVersions(!showVersions)} className="btn-outline !py-1 !px-2 text-xs"><History size={13} /></button>
      </div>
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={(e) => { e.stopPropagation(); setConfirmDelete(false); setDelError(null); }}>
          <div className="w-full max-w-md rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-red-700">{L("Padam Surat Perjanjian?", "Delete Tenancy Agreement?")}</h3>
            <p className="mt-2 text-sm text-gray-700">
              {L("Adakah anda pasti mahu memadam surat perjanjian ini? Surat perjanjian yang dipadam tidak lagi boleh diakses oleh penyewa. Tindakan ini tidak boleh dibatalkan.", "Are you sure you want to delete this tenancy agreement? The deleted agreement will no longer be accessible to the tenant. This action cannot be undone.")}
            </p>
            <div className="mt-3 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
              <p><b>{L("Rujukan", "Reference")}:</b> <span className="font-mono">{agreement.reference}</span></p>
              <p><b>{L("Penyewa", "Tenant")}:</b> {tenantName || "—"}</p>
              <p><b>{L("Hartanah", "Property")}:</b> {propertyName || "—"}</p>
              <p><b>{L("Status", "Status")}:</b> {agreement.status}</p>
            </div>
            {delError && <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{delError}</p>}
            <div className="mt-4 flex gap-2">
              <button disabled={busy} onClick={del} className="btn-danger">
                {busy ? L("Memadam…", "Deleting…") : L("Ya, Padam Perjanjian", "Yes, Delete Agreement")}
              </button>
              <button onClick={() => { setConfirmDelete(false); setDelError(null); }} className="btn-outline">{L("Batal", "Cancel")}</button>
            </div>
          </div>
        </div>
      )}
      {showVersions && (
        <div className="rounded bg-gray-50 p-2 text-xs text-gray-500">
          {agreement.versions.map((v) => (
            <p key={v.versionNumber}>
              v{v.versionNumber} — {new Date(v.createdAt).toLocaleDateString("ms-MY")}
              {v.path && <a href={`/api/files/tenancy-agreements?path=${encodeURIComponent(v.path)}`} target="_blank" className="ml-2 font-semibold text-[#145C43]">PDF</a>}
            </p>
          ))}
        </div>
      )}
      {showUpload && (
        <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); await fetch(`/api/agreements/${agreement.id}`, { method: "PUT", body: new FormData(e.currentTarget) }); setBusy(false); setShowUpload(false); router.refresh(); }} className="space-y-1.5">
          <input type="file" accept=".pdf" name="file" required className="input !py-1.5 text-xs" />
          <button className="btn-primary !py-1 !px-2 text-xs">{L("Muat Naik", "Upload")}</button>
        </form>
      )}
    </div>
  );
}
