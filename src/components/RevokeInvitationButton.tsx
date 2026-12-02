"use client";

import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";

export default function RevokeInvitationButton({ id, lang }: { id: string; lang: "bm" | "en" }) {
  const router = useRouter();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  return (
    <button
      onClick={async () => {
        await fetch(`/api/invitations?id=${id}`, { method: "DELETE" });
        router.refresh();
      }}
      className="btn-danger !py-1 !px-2 text-xs"
    >
      <Ban size={13} /> {L("Batalkan", "Revoke")}
    </button>
  );
}
