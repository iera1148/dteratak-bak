"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

export default function CopyAccountButton({ account, lang, label }: { account: string; lang: "bm" | "en"; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!account) return null;
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(account);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="ml-2 inline-flex items-center gap-1 rounded border border-gray-200 px-2 py-0.5 text-xs text-gray-500 hover:bg-gray-50"
      title={lang === "en" ? "Copy" : "Salin"}
    >
      {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
      {label || (lang === "en" ? "Copy" : "Salin")}
    </button>
  );
}
