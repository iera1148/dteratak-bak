"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, KeyRound, ShieldCheck, ShieldOff, Trash2, Pencil, Check, X } from "lucide-react";
import { fmtDate } from "@/lib/i18n";

type Account = {
  id: string; fullName: string; email: string; phone: string | null; role: string;
  isAdmin: boolean; isActive: boolean; mustChangePassword: boolean;
  lastLoginAt: string | null; createdAt: string; passwordStatus: string;
  assignedProperties: string[];
};

export default function UsersAdminTable({ lang, currentUserId }: { lang: "bm" | "en"; currentUserId: string }) {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { action: string; account: Account; temp?: string }>(null);
  const [editDraft, setEditDraft] = useState<null | { id: string; fullName: string; email: string; phone: string }>(null);
  const [confirmWord, setConfirmWord] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 10;
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/users");
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.error === "UNAUTHORIZED" ? L("Akses administrator diperlukan.", "Administrator access required.") : L("Ralat.", "Error.")); return; }
    setAccounts(data.accounts);
    setSummary(data.summary);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => accounts.filter((a) =>
    (!roleFilter || a.role === roleFilter) &&
    (!statusFilter || (statusFilter === "ACTIVE" ? a.isActive : !a.isActive)) &&
    (!q || a.fullName.toLowerCase().includes(q.toLowerCase()) || a.email.toLowerCase().includes(q.toLowerCase()))
  ), [accounts, q, roleFilter, statusFilter]);
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const view = filtered.slice((page - 1) * perPage, page * perPage);

  async function act(action: string, account: Account, extra: Record<string, unknown> = {}) {
    setBusy(account.id + action);
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId: account.id, ...extra }),
    });
    const data = await res.json();
    setBusy(null);
    setModal(null);
    setConfirmWord("");
    if (!res.ok) {
      setError(data.message || (data.error === "HAS_OBLIGATIONS" ? L("Akaun mempunyai urusan aktif — tidak boleh diproses.", "Account has active obligations — action blocked.") : L("Tindakan gagal.", "Action failed.")));
      return;
    }
    if (action === "RESET_PASSWORD" && data.temporaryPassword) {
      setModal({ action: "TEMP", account, temp: data.temporaryPassword });
    } else {
      setMsg(L("Berjaya.", "Done."));
    }
    load();
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* summary cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          {[
            [L("Jumlah Pengguna", "Total Users"), summary.total, "text-[#123D32]"],
            [L("Pemilik", "Owners"), summary.owners, "text-[#145C43]"],
            [L("Penyewa", "Tenants"), summary.tenants, "text-blue-700"],
            [L("Aktif", "Active"), summary.active, "text-emerald-700"],
            [L("Tidak Aktif", "Inactive"), summary.inactive, "text-red-600"],
            [L("Baharu (30 hari)", "Recent (30d)"), summary.recent, "text-[#C5A46D]"],
          ].map(([label, val, cls]) => (
            <div key={String(label)} className="card p-4">
              <p className="text-xs font-medium text-gray-500">{label}</p>
              <p className={`mt-1 text-xl font-bold ${cls}`}>{val}</p>
            </div>
          ))}
        </div>
      )}

      {/* filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9 w-64" placeholder={L("Cari nama atau emel…", "Search name or email…")} />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input w-auto">
          <option value="">{L("Semua peranan", "All roles")}</option>
          <option value="OWNER">{L("Pemilik", "Owner")}</option>
          <option value="TENANT">{L("Penyewa", "Tenant")}</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input w-auto">
          <option value="">{L("Semua status", "All statuses")}</option>
          <option value="ACTIVE">{L("Aktif", "Active")}</option>
          <option value="INACTIVE">{L("Tidak Aktif", "Inactive")}</option>
        </select>
        <span className="text-sm text-gray-500">{filtered.length} {L("akaun", "accounts")}</span>
      </div>

      {msg && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {/* table */}
      <div className="card overflow-x-auto p-5">
        {loading ? (
          <p className="py-8 text-center text-sm text-gray-400">{L("Sedang memuat…", "Loading…")}</p>
        ) : (
          <table className="w-full min-w-[900px]">
            <thead><tr className="border-b border-gray-100">
              <th className="table-th">No.</th>
              <th className="table-th">{L("Nama", "Full Name")}</th>
              <th className="table-th">{L("Emel", "Email")}</th>
              <th className="table-th">{L("Peranan", "Role")}</th>
              <th className="table-th">{L("Hartanah", "Assigned Property")}</th>
              <th className="table-th">{L("Daftar", "Registered")}</th>
              <th className="table-th">{L("Log masuk terakhir", "Last Login")}</th>
              <th className="table-th">{L("Kata Laluan", "Password")}</th>
              <th className="table-th">{L("Status", "Status")}</th>
              <th className="table-th">{L("Tindakan", "Actions")}</th>
            </tr></thead>
            <tbody>
              {view.map((a, i) => (
                <tr key={a.id} className="border-b border-gray-50">
                  <td className="table-td text-xs text-gray-400">{(page - 1) * perPage + i + 1}</td>
                  <td className="table-td font-medium">{a.fullName}{a.isAdmin && <span className="ml-1 badge bg-[#145C43] text-white">Admin</span>}</td>
                  <td className="table-td text-xs">{a.email}</td>
                  <td className="table-td"><span className={`badge ${a.role === "OWNER" ? "bg-[#E8F4EC] text-[#145C43]" : "bg-blue-50 text-blue-700"}`}>{a.role === "OWNER" ? L("Pemilik", "Owner") : L("Penyewa", "Tenant")}</span></td>
                  <td className="table-td text-xs">{a.assignedProperties.length ? a.assignedProperties.join(", ") : "—"}</td>
                  <td className="table-td text-xs">{fmtDate(a.createdAt, lang)}</td>
                  <td className="table-td text-xs">{a.lastLoginAt ? fmtDate(a.lastLoginAt, lang) : "—"}</td>
                  <td className="table-td text-xs">{a.mustChangePassword ? <span className="badge bg-amber-100 text-amber-800">{L("Tukar diperlukan", "Change required")}</span> : a.passwordStatus}</td>
                  <td className="table-td"><span className={`badge ${a.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>{a.isActive ? L("Aktif", "Active") : L("Tidak Aktif", "Inactive")}</span></td>
                  <td className="table-td">
                    <div className="flex flex-wrap gap-1">
                      <button title={L("Kemas kini maklumat", "Edit info")} onClick={() => setEditDraft({ id: a.id, fullName: a.fullName, email: a.email, phone: a.phone || "" })} className="btn-outline !py-1 !px-2 text-xs"><Pencil size={13} /></button>
                      <button title={L("Reset kata laluan", "Reset password")} onClick={() => setModal({ action: "RESET_PASSWORD", account: a })} className="btn-outline !py-1 !px-2 text-xs"><KeyRound size={13} /></button>
                      {a.isActive && a.id !== currentUserId ? (
                        <button title={L("Nyahaktifkan", "Deactivate")} onClick={() => setModal({ action: "DEACTIVATE", account: a })} className="btn-outline !py-1 !px-2 text-xs"><ShieldOff size={13} /></button>
                      ) : !a.isActive ? (
                        <button title={L("Aktifkan", "Activate")} onClick={() => act("ACTIVATE", a)} disabled={busy === a.id + "ACTIVATE"} className="btn-outline !py-1 !px-2 text-xs"><ShieldCheck size={13} /></button>
                      ) : null}
                      {!a.isAdmin && a.id !== currentUserId && (
                        <button title={L("Padam akaun", "Delete account")} onClick={() => { setModal({ action: "DELETE", account: a }); setConfirmWord(""); }} className="btn-danger !py-1 !px-2"><Trash2 size={13} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {pages > 1 && (
          <div className="mt-3 flex items-center justify-center gap-2 text-sm">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline !py-1 !px-2">←</button>
            <span>{page} / {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-outline !py-1 !px-2">→</button>
          </div>
        )}
      </div>

      {/* modals */}
      {modal && modal.action !== "TEMP" && modal.action !== "EDIT" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setModal(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-[#123D32]">
              {modal.action === "RESET_PASSWORD" ? L("Reset Kata Laluan", "Reset Password") :
               modal.action === "DEACTIVATE" ? L("Nyahaktifkan Akaun", "Deactivate Account") :
               L("Padam Akaun", "Delete Account")}
            </h3>
            <p className="mt-2 text-sm text-gray-700"><b>{modal.account.fullName}</b> — {modal.account.email}</p>
            <p className="mt-2 text-xs text-gray-500">
              {modal.action === "RESET_PASSWORD" && L("Kata laluan sementara akan dijana. Semua sesi akan dibatalkan dan pengguna mesti menukar kata laluan selepas log masuk.", "A temporary password will be generated. All sessions are invalidated and the user must change the password after login.")}
              {modal.action === "DEACTIVATE" && L("Akaun tidak aktif tidak boleh log masuk. Semua sesi akan dibatalkan. Rekod dikekalkan.", "Deactivated accounts cannot log in. All sessions are invalidated. Records are retained.")}
              {modal.action === "DELETE" && L("Akaun akan dipadam. Rekod kewangan dan dokumen penting dikekalkan mengikut polisi data. Tindakan kekal tidak boleh dibuat asal.", "The account will be deleted. Financial records and important documents are retained per data policy. Permanent deletion cannot be undone.")}
            </p>
            {error && <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {modal.action === "DELETE" && (
              <div className="mt-3">
                <label className="label">{L("Taip PADAM untuk mengesahkan", "Type DELETE to confirm")}</label>
                <input value={confirmWord} onChange={(e) => setConfirmWord(e.target.value)} className="input" />
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button
                disabled={busy === modal.account.id + modal.action || (modal.action === "DELETE" && confirmWord.toUpperCase() !== "DELETE")}
                onClick={() => act(modal.action, modal.account)}
                className={modal.action === "DELETE" ? "btn-danger" : "btn-primary"}
              >
                {busy ? "..." : L("Sahkan", "Confirm")}
              </button>
              <button onClick={() => { setModal(null); setError(null); }} className="btn-outline">{L("Batal", "Cancel")}</button>
            </div>
          </div>
        </div>
      )}

      {/* temp password modal */}
      {modal?.action === "TEMP" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6">
            <h3 className="font-bold text-[#123D32]">{L("Kata Laluan Sementara", "Temporary Password")}</h3>
            <p className="mt-2 text-sm text-gray-700">{modal.account.fullName} — {modal.account.email}</p>
            <p className="mt-4 rounded-lg bg-[#E8F4EC] p-4 text-center font-mono text-2xl font-bold tracking-widest text-[#123D32]">{modal.temp}</p>
            <p className="mt-3 text-xs text-amber-700">{L("Papar sekali sahaja. Salin dan kongsi melalui saluran selamat. Pengguna mesti menukar kata laluan selepas log masuk.", "Shown once only. Copy and share via a secure channel. The user must change it after login.")}</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => { navigator.clipboard.writeText(modal.temp || ""); setMsg(L("Kata laluan sementara disalin.", "Temporary password copied.")); }} className="btn-outline">{L("Salin", "Copy")}</button>
              <button onClick={() => { setModal(null); load(); }} className="btn-primary">{L("Tutup", "Close")}</button>
            </div>
          </div>
        </div>
      )}

      {/* edit modal */}
      {editDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditDraft(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-[#123D32]">{L("Kemas Kini Maklumat Akaun", "Edit Account Information")}</h3>
            <div className="mt-4 space-y-3">
              <div><label className="label">{L("Nama penuh", "Full name")}</label><input value={editDraft.fullName} onChange={(e) => setEditDraft({ ...editDraft, fullName: e.target.value })} className="input" /></div>
              <div><label className="label">{L("Emel", "Email")}</label><input value={editDraft.email} onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })} className="input" /></div>
              <div><label className="label">{L("Telefon", "Phone")}</label><input value={editDraft.phone} onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })} className="input" /></div>
            </div>
            {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button disabled={busy === editDraft.id + "EDIT"} onClick={async () => { await act("EDIT", { id: editDraft.id } as Account, { fullName: editDraft.fullName, email: editDraft.email, phone: editDraft.phone }); setEditDraft(null); }} className="btn-primary">
                {busy === editDraft.id + "EDIT" ? "..." : L("Simpan", "Save")}
              </button>
              <button onClick={() => setEditDraft(null)} className="btn-outline">{L("Batal", "Cancel")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
