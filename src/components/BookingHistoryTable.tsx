"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Trash2, Search } from "lucide-react";
import { fmtMYR, fmtDate } from "@/lib/i18n";

type Row = {
  id: string; bookingReference: string; guestName: string; propertyName: string;
  bookingStatus: string; paymentStatus: string; totalAmount: number;
  checkInDate: string; checkOutDate: string; createdAt: string;
  hasVerified: boolean; hasPendingRefund: boolean;
};

const ACTIVE = ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN", "CHECKED_OUT"];

function eligible(r: Row) {
  const blocked: string[] = [];
  if (ACTIVE.includes(r.bookingStatus)) blocked.push("tempahan aktif / active booking");
  if (r.hasVerified) blocked.push("pembayaran disahkan / verified payment");
  if (r.hasPendingRefund) blocked.push("bayaran balik belum selesai / pending refund");
  return { ok: blocked.length === 0, blocked };
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800", APPROVED: "bg-blue-100 text-blue-800",
  UNDER_REVIEW: "bg-purple-100 text-purple-800", CONFIRMED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-700", CANCELLED: "bg-gray-200 text-gray-700",
  EXPIRED: "bg-gray-200 text-gray-700", CHECKED_IN: "bg-teal-100 text-teal-800",
  CHECKED_OUT: "bg-teal-100 text-teal-800", COMPLETED: "bg-emerald-100 text-emerald-800",
};

export default function BookingHistoryTable({ lang, bookings, archived }: { lang: "bm" | "en"; bookings: Row[]; archived: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [confirmBulk, setConfirmBulk] = useState<null | "DELETE" | "ARCHIVE">(null);
  const [confirmWord, setConfirmWord] = useState("");
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const filtered = bookings.filter((b) => !q || b.bookingReference.toLowerCase().includes(q.toLowerCase()) || b.guestName.toLowerCase().includes(q.toLowerCase()));
  const eligibleCount = Array.from(selected).filter((id) => { const r = filtered.find((x) => x.id === id); return r && eligible(r).ok; }).length;
  const restrictedCount = selected.size - eligibleCount;

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }

  async function run(action: "ARCHIVE" | "RESTORE" | "DELETE") {
    setBusy(true);
    setSummary(null);
    const res = await fetch("/api/bookings/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, bookingIds: Array.from(selected) }),
    });
    const data = await res.json();
    setBusy(false);
    setConfirmBulk(null);
    setConfirmWord("");
    setSelected(new Set());
    if (!res.ok) { setSummary(L("Operasi gagal.", "Operation failed.")); return; }
    const parts: string[] = [];
    if (data.deleted) parts.push(L(`${data.deleted} rekod dipadam.`, `${data.deleted} record(s) deleted.`));
    if (data.archived) parts.push(L(`${data.archived} rekod diarkibkan.`, `${data.archived} record(s) archived.`));
    if (data.restored) parts.push(L(`${data.restored} rekod dipulihkan.`, `${data.restored} record(s) restored.`));
    if (data.restricted?.length) parts.push(L(`${data.restricted.length} rekod tidak dapat dipadam (rekod kewangan/aktif).`, `${data.restricted.length} record(s) could not be deleted (financial/active).`));
    setSummary(parts.join(" "));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9 w-64" placeholder={L("Cari ID atau nama tetamu", "Search ID or guest name")} />
        </div>
        <a href={archived ? "/owner/booking-history" : "/owner/booking-history?archived=1"} className="btn-outline">
          <Archive size={14} /> {archived ? L("Sejarah Biasa", "Ordinary History") : L("Tempahan Diarkibkan", "Archived Bookings")}
        </a>
      </div>

      {selected.size > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-[#145C43]/30 bg-[#E8F4EC]/40 p-4 text-sm">
          <p><b>{selected.size}</b> {L("rekod tempahan dipilih.", "booking record(s) selected.")} {eligibleCount < selected.size && <span className="text-amber-700">({eligibleCount} {L("layak dipadam", "deletion-eligible")}, {restrictedCount} {L("dilindungi", "protected")})</span>}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSelected(new Set())} className="btn-outline !py-1.5 text-xs">{L("Kosongkan Pilihan", "Clear Selection")}</button>
            <button onClick={() => setConfirmBulk("ARCHIVE")} disabled={busy} className="btn-outline !py-1.5 text-xs"><Archive size={13} /> {L("Arkibkan Dipilih", "Archive Selected")}</button>
            <button onClick={() => setConfirmBulk("DELETE")} disabled={busy || eligibleCount === 0} className="btn-danger"><Trash2 size={13} /> {L("Padam Dipilih", "Delete Selected")}</button>
          </div>
        </div>
      )}

      {summary && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{summary}</p>}

      {confirmBulk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setConfirmBulk(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-[#123D32]">{confirmBulk === "DELETE" ? L("Padam Rekod Tempahan", "Delete Booking Records") : L("Arkibkan Rekod Tempahan", "Archive Booking Records")}</h3>
            <p className="mt-2 text-sm text-gray-700">
              {selected.size} {L("rekod dipilih.", "record(s) selected.")}{" "}
              {confirmBulk === "DELETE" && <>{eligibleCount} {L("layak dipadam secara kekal.", "eligible for permanent deletion.")} {restrictedCount > 0 && <b>{restrictedCount} {L("dilindungi dan tidak akan dipadam.", "protected and will not be deleted.")}</b>}</>}
            </p>
            <p className="mt-2 text-xs text-gray-500">
              {L("Rekod tempahan yang layak akan dipadam secara kekal. Rekod pembayaran dan dokumen penting tidak akan dipadam secara automatik. Tindakan kekal tidak boleh dibuat asal.", "Eligible records will be permanently deleted. Payment records and important documents are not automatically deleted. Permanent actions cannot be undone.")}
            </p>
            {confirmBulk === "DELETE" && selected.size >= 5 && (
              <div className="mt-3">
                <label className="label">{L("Taip DELETE untuk mengesahkan", "Type DELETE to confirm")}</label>
                <input value={confirmWord} onChange={(e) => setConfirmWord(e.target.value)} className="input" />
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button
                disabled={busy || (confirmBulk === "DELETE" && selected.size >= 5 && confirmWord.toUpperCase() !== "DELETE")}
                onClick={() => run(confirmBulk)}
                className={confirmBulk === "DELETE" ? "btn-danger" : "btn-primary"}
              >
                {busy ? "..." : confirmBulk === "DELETE" ? L("Padam Layak", "Delete Eligible") : L("Arkibkan", "Archive")}
              </button>
              <button onClick={() => setConfirmBulk(null)} className="btn-outline">{L("Batal", "Cancel")}</button>
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-x-auto p-5">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">{L("Tiada rekod tempahan.", "No booking records.")}</p>
        ) : (
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="border-b border-gray-100">
                {!archived && <th className="table-th w-8"></th>}
                <th className="table-th">{L("Rujukan", "Reference")}</th>
                <th className="table-th">{L("Tetamu", "Guest")}</th>
                <th className="table-th">{L("Hartanah", "Property")}</th>
                <th className="table-th">{L("Tarikh", "Dates")}</th>
                <th className="table-th">{t("amount", lang)}</th>
                <th className="table-th">{t("status", lang)}</th>
                <th className="table-th">{t("actions", lang)}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const el = eligible(r);
                return (
                  <tr key={r.id} className="border-b border-gray-50">
                    {!archived && (
                      <td className="table-td"><input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4" /></td>
                    )}
                    <td className="table-td font-mono text-xs">{r.bookingReference}</td>
                    <td className="table-td">{r.guestName}</td>
                    <td className="table-td text-xs">{r.propertyName}</td>
                    <td className="table-td text-xs">{fmtDate(r.checkInDate, lang)} → {fmtDate(r.checkOutDate, lang)}</td>
                    <td className="table-td">{fmtMYR(r.totalAmount)}</td>
                    <td className="table-td">
                      <span className={`badge ${STATUS_COLORS[r.bookingStatus] || "bg-gray-100"}`}>{r.bookingStatus}</span>
                      <span className="ml-1 badge bg-gray-100 text-gray-600">{r.paymentStatus}</span>
                    </td>
                    <td className="table-td">
                      <div className="flex gap-1">
                        {archived ? (
                          <button disabled={busy} onClick={async () => { setSelected(new Set([r.id])); await run("RESTORE"); }} className="btn-outline !py-1 !px-2 text-xs">
                            {L("Pulihkan", "Restore")}
                          </button>
                        ) : (
                          <>
                            {!ACTIVE.includes(r.bookingStatus) && (
                              <button title={L("Arkibkan", "Archive")} onClick={async () => { setSelected(new Set([r.id])); setConfirmBulk("ARCHIVE"); }} className="btn-outline !py-1 !px-2 text-xs"><Archive size={13} /></button>
                            )}
                            {el.ok && !archived && (
                              <button title={L("Padam", "Delete")} onClick={async () => { setSelected(new Set([r.id])); setConfirmBulk("DELETE"); }} className="btn-danger !py-1 !px-2"><Trash2 size={13} /></button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function t(key: string, lang: "bm" | "en") {
  const d = require("@/lib/i18n").dict as Record<string, { bm: string; en: string }>;
  return d[key] ? d[key][lang] : key;
}
