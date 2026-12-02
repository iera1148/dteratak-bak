"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function AvailabilityBlockForm({ propertyId, lang }: { propertyId: string; lang: "bm" | "en" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function block(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    await fetch("/api/properties/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId,
        startDate: form.get("startDate"),
        endDate: form.get("endDate"),
        action: "BLOCK",
      }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <form onSubmit={block} className="card flex flex-wrap items-end gap-3 p-4">
      <div>
        <label className="label">{L("Dari", "From")}</label>
        <input name="startDate" type="date" required className="input" />
      </div>
      <div>
        <label className="label">{L("Hingga", "To")} ({L("eksklusif", "exclusive")})</label>
        <input name="endDate" type="date" required className="input" />
      </div>
      <button disabled={busy} className="btn-primary"><Lock size={15} /> {L("Blok Tarikh", "Block Dates")}</button>
    </form>
  );
}
