"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, X } from "lucide-react";

export default function MaintenanceActions({
  lang, report,
}: {
  lang: "bm" | "en";
  report: { id: string; status: string; title: string; imageStoragePath: string | null };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [viewImage, setViewImage] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function update(status: string) {
    setBusy(true);
    await fetch("/api/maintenance", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: report.id, status, remarks }),
    });
    setBusy(false);
    setRemarks("");
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={1} className="input !py-1.5 text-sm" placeholder={L("Catatan", "Remarks")} />
      <div className="flex flex-wrap gap-2">
        {report.status !== "IN_PROGRESS" && report.status !== "RESOLVED" && (
          <button disabled={busy} onClick={() => update("IN_PROGRESS")} className="btn-outline !py-1.5 text-sm">{L("Mulakan Proses", "In Progress")}</button>
        )}
        {report.status !== "RESOLVED" && (
          <button disabled={busy} onClick={() => update("RESOLVED")} className="btn-primary !py-1.5 text-sm">{L("Selesaikan", "Resolve")}</button>
        )}
        {report.status === "SUBMITTED" && (
          <button disabled={busy} onClick={() => update("REJECTED")} className="btn-danger">{L("Tolak", "Reject")}</button>
        )}
        {report.imageStoragePath && (
          <button onClick={() => setViewImage(report.imageStoragePath)} className="btn-outline !py-1.5 text-sm"><Eye size={14} /> {L("Gambar", "Photo")}</button>
        )}
      </div>
      {viewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8" onClick={() => setViewImage(null)}>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button className="absolute -top-8 right-0 text-white" onClick={() => setViewImage(null)}><X size={24} /></button>
            <img src={`/api/files/maintenance?path=${encodeURIComponent(viewImage)}`} alt="" className="max-h-[80vh] rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
