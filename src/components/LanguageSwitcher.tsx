"use client";

import { usePathname, useRouter } from "next/navigation";
import { LANG_COOKIE } from "@/lib/utils";

export default function LanguageSwitcher({ lang, className = "" }: { lang: "bm" | "en"; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();

  function switchTo(next: "bm" | "en") {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${365 * 86400}`;
    router.refresh();
  }

  return (
    <div className={`flex items-center gap-1 text-sm font-semibold ${className}`}>
      <button
        onClick={() => switchTo("bm")}
        className={lang === "bm" ? "text-[#145C43] underline underline-offset-4" : "text-gray-500 hover:text-gray-800"}
      >
        BM
      </button>
      <span className="text-gray-300">|</span>
      <button
        onClick={() => switchTo("en")}
        className={lang === "en" ? "text-[#145C43] underline underline-offset-4" : "text-gray-500 hover:text-gray-800"}
      >
        EN
      </button>
    </div>
  );
}
