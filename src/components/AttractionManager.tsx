"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AttractionManager({
  propertyId, attractions, lang,
}: {
  propertyId: string;
  attractions: { id: string; attractionName: string; category: string; address: string | null; description: string | null; latitude: number | null; longitude: number | null }[];
  lang: "bm" | "en";
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const categories = [
    ["TOURIST", L("Tempat pelancongan", "Tourist attraction")],
    ["RESTAURANT", L("Restoran", "Restaurant")],
    ["SHOPPING", L("Pusat membeli-belah", "Shopping centre")],
    ["HOSPITAL", L("Hospital", "Hospital")],
    ["UNIVERSITY", L("Universiti", "University")],
    ["MOSQUE", L("Masjid", "Mosque")],
    ["TRANSPORT", L("Pengangkutan awam", "Public transport")],
    ["RECREATION", L("Kawasan rekreasi", "Recreational area")],
  ];

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    await fetch("/api/properties/attractions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId,
        attractionName: form.get("attractionName"),
        category: form.get("category"),
        address: form.get("address"),
        description: form.get("description"),
        latitude: form.get("latitude"),
        longitude: form.get("longitude"),
      }),
    });
    setShowForm(false);
    router.refresh();
  }

  async function remove(id: string) {
    await fetch(`/api/properties/attractions?id=${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[#123D32]">{L("Tempat Menarik Berdekatan", "Nearby Attractions")}</h3>
        <button onClick={() => setShowForm(!showForm)} className="btn-outline !py-1.5 !px-3 text-xs">
          {showForm ? L("Batal", "Cancel") : `+ ${L("Tambah", "Add")}`}
        </button>
      </div>

      {showForm && (
        <form onSubmit={add} className="mt-4 grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Nama tempat", "Attraction name")}</label>
            <input name="attractionName" required className="input" />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label">{L("Kategori", "Category")}</label>
            <select name="category" className="input">{categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          <div className="col-span-2">
            <label className="label">{L("Alamat / lokasi", "Address / location")}</label>
            <input name="address" className="input" />
          </div>
          <div className="col-span-2">
            <label className="label">{L("Penerangan", "Description")}</label>
            <textarea name="description" rows={2} className="input" />
          </div>
          <div>
            <label className="label">Latitude</label>
            <input name="latitude" type="number" step="any" className="input" placeholder="3.1390" />
          </div>
          <div>
            <label className="label">Longitude</label>
            <input name="longitude" type="number" step="any" className="input" placeholder="101.6869" />
          </div>
          <button className="btn-primary col-span-2">{L("Simpan", "Save")}</button>
        </form>
      )}

      <div className="mt-4 space-y-2">
        {attractions.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 text-sm">
            <div>
              <p className="font-medium text-[#123D32]">{a.attractionName}</p>
              <p className="text-xs text-gray-500">{a.category}{a.address ? ` · ${a.address}` : ""}</p>
            </div>
            <button onClick={() => remove(a.id)} className="text-red-400 hover:text-red-600"><Trash2Icon /></button>
          </div>
        ))}
        {attractions.length === 0 && <p className="text-sm text-gray-400">{L("Tiada tempat menarik ditambah.", "No attractions added.")}</p>}
      </div>
    </div>
  );
}

function Trash2Icon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>;
}
