"use client";

import { useEffect, useState } from "react";
import { fmtDateTime } from "@/lib/i18n";

export default function NotificationList({ lang }: { lang: "bm" | "en" }) {
  const [items, setItems] = useState<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function load() {
    const res = await fetch("/api/notifications");
    const data = await res.json();
    setItems(data.notifications || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function markAll() {
    await fetch("/api/notifications", { method: "POST" });
    load();
  }

  if (loading) return <p className="text-sm text-gray-400">{L("Sedang memuat...", "Loading...")}</p>;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button onClick={markAll} className="btn-outline !py-1.5 text-sm">{L("Tanda semua dibaca", "Mark all as read")}</button>
      </div>
      {items.length === 0 ? (
        <p className="card p-10 text-center text-sm text-gray-400">{L("Tiada pemberitahuan.", "No notifications.")}</p>
      ) : (
        items.map((n) => (
          <div key={n.id} className={`card p-4 ${!n.isRead ? "border-l-4 border-l-[#145C43] bg-[#E8F4EC]/50" : ""}`}>
            <p className="font-bold text-[#123D32]">{n.title}</p>
            <p className="text-sm text-gray-600">{n.message}</p>
            <p className="mt-1 text-xs text-gray-400">{fmtDateTime(n.createdAt, lang)}</p>
          </div>
        ))
      )}
    </div>
  );
}
