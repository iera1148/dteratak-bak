"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";
import { t, type Lang } from "@/lib/i18n";

export default function PublicNav({ lang, sessionRole }: { lang: Lang; sessionRole?: "OWNER" | "TENANT" | null }) {
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/", label: t("nav_home", lang) },
    { href: "/homestay", label: t("nav_homestay", lang) },
    { href: "/about", label: t("nav_about", lang) },
    { href: "/track", label: t("nav_track", lang) },
    { href: "/contact", label: t("nav_contact", lang) },
  ];
  const dashHref = sessionRole === "OWNER" ? "/owner" : sessionRole === "TENANT" ? "/tenant" : null;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8F4EC] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center">
          <img src="/logo-horizontal.png" alt="D'Teratak Bak" className="h-10 w-auto" />
        </Link>
        <nav className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-medium text-gray-700 transition hover:text-[#145C43]">
              {l.label}
            </Link>
          ))}
          <LanguageSwitcher lang={lang} />
          {dashHref ? (
            <Link href={dashHref} className="btn-primary !py-2 !px-4">
              {t("dashboard", lang)}
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="btn-outline !py-2 !px-4">{t("nav_login", lang)}</Link>
              <Link href="/access" className="btn-primary !py-2 !px-4">{t("nav_register_owner", lang)}</Link>
            </div>
          )}
        </nav>
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
      {open && (
        <div className="border-t border-gray-100 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-3">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="text-sm font-medium text-gray-700">
                {l.label}
              </Link>
            ))}
            <LanguageSwitcher lang={lang} />
            {dashHref ? (
              <Link href={dashHref} className="btn-primary">{t("dashboard", lang)}</Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="btn-outline">{t("nav_login", lang)}</Link>
                <Link href="/access" onClick={() => setOpen(false)} className="btn-primary">{t("nav_register_owner", lang)}</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
