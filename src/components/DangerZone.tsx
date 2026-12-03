"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";

export default function DangerZone({ lang, role }: { lang: "bm" | "en"; role: "OWNER" | "TENANT" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmWord, setConfirmWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, confirmWord }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        INVALID_PASSWORD: L("Kata laluan tidak betul.", "Incorrect password."),
        CONFIRMATION_REQUIRED: L("Sila taip PADAM atau DELETE untuk mengesahkan.", "Please type PADAM or DELETE to confirm."),
        HAS_OBLIGATIONS: role === "OWNER"
          ? L("Akaun tidak boleh dipadam kerana masih mempunyai properti diterbitkan, tempahan aktif, penyewa aktif atau bayaran menunggu pengesahan. Selesaikan urusan tersebut dahulu.", "Account cannot be deleted while you have published properties, active bookings, active tenants or pending payment verifications. Resolve them first.")
          : L("Akaun tidak boleh dipadam kerana anda masih mempunyai sewaan aktif atau bayaran menunggu pengesahan. Sila hubungi pemilik anda.", "Account cannot be deleted while you have an active tenancy or pending payment verification. Please contact your owner."),
        UNAUTHORIZED: L("Sesi tamat.", "Session expired."),
      };
      setError(map[data.error] || L("Pemadaman akaun gagal.", "Account deletion failed."));
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-red-200 bg-red-50/50 p-6">
      <h3 className="flex items-center gap-2 font-bold text-red-700"><AlertTriangle size={17} /> {L("Zon Berbahaya", "Danger Zone")}</h3>
      <p className="mt-1 text-sm text-gray-600">
        {L(
          "Memadam akaun akan menyebabkan anda kehilangan akses ke D'Teratak Bak. Rekod transaksi dan dokumen yang diperlukan dikekalkan untuk tujuan pentadbiran dan pematuhan.",
          "Deleting your account removes your access to D'Teratak Bak. Required transaction records and documents are retained for administrative and compliance purposes."
        )}
      </p>
      {!open ? (
        <button onClick={() => setOpen(true)} className="btn-danger mt-3">{L("Padam Akaun", "Delete Account")}</button>
      ) : (
        <form onSubmit={submit} className="mt-3 max-w-md space-y-3 rounded-lg border border-red-200 bg-white p-4">
          <p className="text-sm font-semibold text-red-700">{L("Padam Akaun", "Delete Account")}</p>
          <p className="text-xs text-gray-600">
            {L(
              "Adakah anda pasti mahu memadam akaun anda? Pastikan semua urusan tempahan, bayaran dan penyewaan telah diselesaikan.",
              "Are you sure you want to delete your account? Ensure all bookings, payments and tenancy matters have been resolved."
            )}
          </p>
          <div>
            <label className="label">{L("Kata laluan semasa", "Current password")}</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" required />
          </div>
          <div>
            <label className="label">{L("Taip PADAM atau DELETE untuk mengesahkan", "Type PADAM or DELETE to confirm")}</label>
            <input value={confirmWord} onChange={(e) => setConfirmWord(e.target.value)} className="input" required />
          </div>
          {error && <p className="rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button disabled={busy || !["PADAM", "DELETE"].includes(confirmWord.toUpperCase())} className="btn-danger">
              {busy ? L("Memadam akaun...", "Deleting account...") : L("Sahkan Pemadaman", "Confirm Deletion")}
            </button>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} className="btn-outline">{L("Batal", "Cancel")}</button>
          </div>
        </form>
      )}
    </div>
  );
}
