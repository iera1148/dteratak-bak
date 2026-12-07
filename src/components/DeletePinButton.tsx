"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export default function DeletePinButton({ id, lang, used }: { id: string; lang: "bm" | "en"; used: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function del(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/invitations?id=${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(L("Pemadaman gagal. Sila cuba lagi.", "Deletion failed. Please try again."));
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }} title={L("Padam PIN", "Delete PIN")} className="btn-danger !py-1 !px-2 text-xs">
        <Trash2 size={13} /> {L("Padam PIN", "Delete PIN")}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={(e) => { e.stopPropagation(); setOpen(false); }}>
          <div className="w-full max-w-md rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-red-700">{L("Padam PIN Jemputan", "Delete Invitation PIN")}</h3>
            <p className="mt-2 text-sm text-gray-700">
              {used
                ? L("PIN ini telah digunakan. Rekod jemputan akan dikeluarkan daripada senarai pengurusan. Akaun penyewa, perjanjian sewaan dan rekod bayaran yang berkaitan KEKAL dikekalkan.", "This PIN has been used. The invitation record will be removed from the management list. The tenant account, tenancy agreement and payment records remain preserved.")
                : L("Adakah anda pasti mahu memadam PIN jemputan ini? PIN yang dipadam tidak boleh digunakan lagi untuk pendaftaran penyewa dan tidak akan muncul semula dalam senarai pengurusan.", "Are you sure you want to delete this invitation PIN? A deleted PIN can never be used for tenant registration again and will not reappear in the management list.")}
            </p>
            {error && <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="mt-4 flex gap-2">
              <form onSubmit={del}>
                <button disabled={busy} className="btn-danger">
                  {busy ? L("Memadam…", "Deleting…") : L("Sahkan Padam", "Confirm Delete")}
                </button>
              </form>
              <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(false); setError(null); }} className="btn-outline">{L("Batal", "Cancel")}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
