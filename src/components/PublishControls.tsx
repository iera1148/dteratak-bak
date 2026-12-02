"use client";

import { useRouter } from "next/navigation";

export default function PublishControls({
  propertyId, status, lang,
}: {
  propertyId: string;
  status: string;
  lang: "bm" | "en";
}) {
  const router = useRouter();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function setStatus(next: string) {
    await fetch("/api/properties", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: propertyId, status: next }),
    });
    router.refresh();
  }

  const isHomestay = true; // controls shown for any property; publish only relevant for homestays

  return (
    <div className="flex gap-2">
      {["PUBLISHED", "UNAVAILABLE", "OCCUPIED", "DRAFT"].map((s) => {
        const label =
          s === "PUBLISHED" ? L("Terbitkan", "Publish") :
          s === "UNAVAILABLE" ? L("Nyahbitkan", "Unpublish") :
          s === "OCCUPIED" ? L("Diduduki", "Occupied") :
          L("Draf", "Draft");
        const active = status === s;
        if (active) {
          return <span key={s} className="badge bg-[#145C43] text-white self-center">{label}</span>;
        }
        return (
          <button key={s} onClick={() => setStatus(s)} className="btn-outline !py-1.5 !px-3 text-xs">
            {label}
          </button>
        );
      })}
    </div>
  );
}
