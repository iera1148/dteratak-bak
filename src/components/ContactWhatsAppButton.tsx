"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { waLink } from "@/lib/utils";

export default function ContactWhatsAppButton({ phone, lang }: { phone: string; lang: "bm" | "en" }) {
  const [msg, setMsg] = useState(
    lang === "en"
      ? "Hello and greetings.\n\nI am interested in learning more about the accommodation and residential rental services offered by D'Teratak Bak.\n\nMay I know more about property availability, pricing and the booking process?\n\nThank you."
      : "Assalamualaikum dan Salam Sejahtera.\n\nSaya berminat untuk mendapatkan maklumat lanjut mengenai perkhidmatan penginapan dan rumah sewa yang ditawarkan oleh D'Teratak Bak.\n\nBoleh saya mendapatkan maklumat lanjut mengenai ketersediaan penginapan, kadar harga dan proses tempahan?\n\nTerima kasih."
  );
  const [editing, setEditing] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  return (
    <div>
      <a href={waLink(phone, msg)} target="_blank" rel="noreferrer" className="btn-primary !px-6 !py-3">
        <MessageCircle size={18} /> {L("WhatsApp Pemilik", "WhatsApp Owner")}
      </a>
      <button onClick={() => setEditing(!editing)} className="ml-3 text-sm font-semibold text-[#145C43] hover:underline">
        {editing ? L("Tutup editor", "Close editor") : L("Edit mesej", "Edit message")}
      </button>
      {editing && (
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={6} className="input mt-3 max-w-xl text-sm" />
      )}
    </div>
  );
}
