"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Trash2, Archive, ArchiveRestore, Eye, Pencil, Images } from "lucide-react";

export default function PropertyActions({
  lang, propertyId, propertyName, status, hasBookings,
}: {
  lang: "bm" | "en";
  propertyId: string;
  propertyName: string;
  status: string;
  hasBookings: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function doSetStatus(e: React.MouseEvent, next: string) {
    e.preventDefault();
    e.stopPropagation();
    await setStatus(next, "", "");
  }

  async function setStatus(next: string, msgBm: string, msgEn: string) {
    setBusy(true);
    const res = await fetch("/api/properties", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: propertyId, status: next }),
    });
    setBusy(false);
    setOpen(false);
    if (res.ok) router.refresh();
  }

  async function deleteProperty(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/properties?id=${propertyId}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const reasons = (data.reasons || []).join(", ");
      setError(
        data.error === "HAS_ACTIVE_OBLIGATIONS"
          ? L(`Hartanah ini tidak boleh dipadam kerana masih mempunyai: ${reasons}. Sila selesaikan semua urusan sebelum meneruskan.`, `This property cannot be deleted because it still has: ${reasons}. Resolve all obligations first.`)
          : L("Pemadaman gagal. Sila cuba lagi.", "Deletion failed. Please try again.")
      );
      return;
    }
    setOpen(false);
    router.push("/owner/properties");
    router.refresh();
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button aria-label={L("Tindakan", "Actions")} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-20 w-56 rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
          <a href={`/owner/properties/${propertyId}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"><Pencil size={14} /> {L("Edit Hartanah", "Edit Property")}</a>
          <a href={`/owner/properties/${propertyId}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"><Images size={14} /> {L("Urus Gambar", "Manage Photos")}</a>
          <div className="my-1 border-t border-gray-100" />
          {status !== "PUBLISHED" && (
            <button disabled={busy} onClick={(e) => doSetStatus(e, "PUBLISHED")} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">{L("Terbitkan Hartanah", "Publish Property")}</button>
          )}
          {status === "PUBLISHED" && (
            <button disabled={busy} onClick={(e) => doSetStatus(e, "UNAVAILABLE")} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">{L("Nyahterbitkan Hartanah", "Unpublish Property")}</button>
          )}
          {status !== "ARCHIVED" ? (
            <button disabled={busy} onClick={(e) => doSetStatus(e, "ARCHIVED")} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"><Archive size={14} /> {L("Arkibkan Hartanah", "Archive Property")}</button>
          ) : (
            <button disabled={busy} onClick={(e) => doSetStatus(e, "DRAFT")} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"><ArchiveRestore size={14} /> {L("Pulihkan", "Restore")}</button>
          )}
          <div className="my-1 border-t border-gray-100" />
          <button onClick={() => setConfirmDelete(true)} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50">
            <Trash2 size={14} /> {L("Padam Hartanah", "Delete Property")}
          </button>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setConfirmDelete(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-red-700">{L("Padam Hartanah", "Delete Property")}</h3>
            <p className="mt-2 text-sm text-gray-700">
              {L(`Adakah anda pasti mahu memadam hartanah "${propertyName}"?`, `Are you sure you want to delete "${propertyName}"?`)}
            </p>
            <p className="mt-2 text-xs text-gray-500">
              {L(
                "Hartanah ini tidak lagi akan dipaparkan dalam senarai hartanah atau menerima tempahan baharu selepas pemadaman berjaya. Rekod tempahan, pembayaran dan perjanjian terdahulu yang perlu disimpan tidak akan dipadam secara automatik. Tindakan pemadaman kekal tidak boleh dibuat asal.",
                "This property will no longer appear in property listings or accept new bookings after successful deletion. Historical bookings, payments and agreements that must be retained will not be automatically deleted. Permanent deletion cannot be undone."
              )}
            </p>
            <label className="label mt-3">{L(`Taip "PADAM" untuk mengesahkan`, `Type "PADAM" or "DELETE" to confirm`)}</label>
            <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="input" placeholder="PADAM / DELETE" />
            {error && <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="mt-4 flex gap-2">
              <form onSubmit={deleteProperty} className="contents">
                <button disabled={busy || !["PADAM", "DELETE"].includes(confirmText.toUpperCase())} className="btn-danger">
                  {busy ? L("Memadam hartanah...", "Deleting property...") : L("Padam Kekal", "Delete Permanently")}
                </button>
              </form>
              <button onClick={() => { setConfirmDelete(false); setError(null); setConfirmText(""); }} className="btn-outline">{L("Batal", "Cancel")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
