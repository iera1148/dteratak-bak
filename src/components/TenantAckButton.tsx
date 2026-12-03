"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

export default function TenantAckButton({ lang, agreementId }: { lang: "bm" | "en"; agreementId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  return (
    <button
      disabled={busy}
      onClick={async () => {
        if (!confirm(L("Sahkan anda telah menerima perjanjian ini? Ini bukan tandatangan digital.", "Confirm you have received this agreement? This is not a digital signature."))) return;
        setBusy(true);
        await fetch(`/api/agreements/${agreementId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "ACKNOWLEDGE" }),
        });
        setBusy(false);
        router.refresh();
      }}
      className="btn-outline"
    >
      <CheckCircle2 size={15} /> {L("Akui Penerimaan", "Acknowledge Receipt")}
    </button>
  );
}
