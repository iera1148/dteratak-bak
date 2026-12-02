"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Eye, X } from "lucide-react";
import { fmtMYR, fmtDate, t } from "@/lib/i18n";

const CATEGORIES: Record<string, [string, string]> = {
  MAINTENANCE: ["Penyelenggaraan", "Maintenance"],
  REPAIRS: ["Pembaikan", "Repairs"],
  UTILITIES: ["Utiliti", "Utilities"],
  CLEANING: ["Pembersihan", "Cleaning"],
  FURNITURE: ["Perabot", "Furniture"],
  SUPPLIES: ["Bekalan rumah", "Property supplies"],
  INTERNET: ["Internet", "Internet"],
  INSURANCE: ["Insurans", "Insurance"],
  OTHER: ["Lain-lain", "Other"],
};

export default function ExpenseManager({
  lang, properties, expenses,
}: {
  lang: "bm" | "en";
  properties: { id: string; propertyName: string }[];
  expenses: { id: string; category: string; description: string; amount: number; expenseDate: string; attachmentStoragePath: string | null; propertyName: string }[];
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<string | null>(null);
  const [viewDoc, setViewDoc] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function uploadReceipt(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/expenses", { method: "PUT", body: form });
    const data = await res.json();
    if (res.ok) setAttachment(data.storagePath);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: form.get("propertyId"), category: form.get("category"),
        description: form.get("description"), amount: form.get("amount"),
        expenseDate: form.get("expenseDate"), attachmentStoragePath: attachment,
      }),
    });
    setBusy(false);
    setShowForm(false);
    setAttachment(null);
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm(L("Padam perbelanjaan ini?", "Delete this expense?"))) return;
    await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DELETE", id }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className="btn-primary"><Plus size={15} /> {showForm ? L("Batal", "Cancel") : L("Tambah Perbelanjaan", "Add Expense")}</button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card grid grid-cols-2 gap-4 p-5">
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Properti", "Property")}</label>
            <select name="propertyId" className="input" required>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.propertyName}</option>)}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Kategori perbelanjaan", "Expense category")}</label>
            <select name="category" className="input">
              {Object.entries(CATEGORIES).map(([v, [bm, en]]) => <option key={v} value={v}>{lang === "en" ? en : bm}</option>)}
            </select>
          </div>
          <div className="col-span-2"><label className="label">{L("Penerangan", "Description")} *</label><input name="description" required className="input" /></div>
          <div><label className="label">{L("Jumlah (RM)", "Amount (RM)")} *</label><input name="amount" type="number" step="0.01" min="0.01" required className="input" /></div>
          <div><label className="label">{L("Tarikh perbelanjaan", "Expense date")} *</label><input name="expenseDate" type="date" required className="input" defaultValue={new Date().toISOString().split("T")[0]} /></div>
          <div className="col-span-2">
            <label className="label">{L("Resit (pilihan)", "Receipt (optional)")}</label>
            <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={uploadReceipt} className="input" />
            {attachment && <p className="mt-1 text-xs text-emerald-600">{L("Resit dilampirkan.", "Receipt attached.")}</p>}
          </div>
          <button disabled={busy} className="btn-primary col-span-2">{busy ? "..." : L("Simpan", "Save")}</button>
        </form>
      )}

      <div className="card overflow-x-auto p-5">
        <table className="w-full min-w-[700px]">
          <thead><tr className="border-b border-gray-100">
            <th className="table-th">{t("date", lang)}</th>
            <th className="table-th">{L("Properti", "Property")}</th>
            <th className="table-th">{L("Kategori", "Category")}</th>
            <th className="table-th">{L("Penerangan", "Description")}</th>
            <th className="table-th">{t("amount", lang)}</th>
            <th className="table-th">{t("actions", lang)}</th>
          </tr></thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id} className="border-b border-gray-50">
                <td className="table-td text-xs">{fmtDate(e.expenseDate, lang)}</td>
                <td className="table-td">{e.propertyName}</td>
                <td className="table-td">{CATEGORIES[e.category] ? (lang === "en" ? CATEGORIES[e.category][1] : CATEGORIES[e.category][0]) : e.category}</td>
                <td className="table-td">{e.description}</td>
                <td className="table-td font-semibold text-red-600">-{fmtMYR(e.amount)}</td>
                <td className="table-td">
                  <div className="flex gap-1">
                    {e.attachmentStoragePath && (
                      <button onClick={() => setViewDoc(e.attachmentStoragePath)} className="btn-outline !py-1 !px-2 text-xs"><Eye size={13} /></button>
                    )}
                    <button onClick={() => remove(e.id)} className="btn-danger !py-1 !px-2"><Trash2 size={13} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {expenses.length === 0 && <p className="py-6 text-center text-sm text-gray-400">{L("Tiada perbelanjaan direkodkan.", "No expenses recorded.")}</p>}
      </div>

      {viewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8" onClick={() => setViewDoc(null)}>
          <div className="relative max-h-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <button className="absolute -top-8 right-0 text-white" onClick={() => setViewDoc(null)}><X size={24} /></button>
            {viewDoc.endsWith(".pdf") ? (
              <iframe src={`/api/files/expenses?path=${encodeURIComponent(viewDoc)}`} className="h-[80vh] w-[600px] rounded-lg bg-white" />
            ) : (
              <img src={`/api/files/expenses?path=${encodeURIComponent(viewDoc)}`} alt="" className="max-h-[80vh] rounded-lg" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
