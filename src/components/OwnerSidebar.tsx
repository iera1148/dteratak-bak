"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Home, CalendarCheck, CalendarDays, Users, UserPlus, Banknote,
  CreditCard, FileText, Wrench, Receipt, BarChart3, Bell, Settings, LogOut, Menu, X, Contact,
  UserCog, History as HistoryIcon,
} from "lucide-react";

export default function OwnerSidebar({
  lang,
  fullName,
  unread,
  isAdmin,
}: {
  lang: "bm" | "en";
  fullName: string;
  unread: number;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const items = [
    { href: "/owner", icon: LayoutDashboard, label: L("Ringkasan", "Overview") },
    { href: "/owner/properties", icon: Home, label: L("Properti Saya", "My Properties") },
    { href: "/owner/bookings", icon: CalendarCheck, label: L("Tempahan Homestay", "Homestay Bookings") },
    { href: "/owner/booking-history", icon: HistoryIcon, label: L("Sejarah Tempahan", "Booking History") },
    { href: "/owner/calendar", icon: CalendarDays, label: L("Kalendar Ketersediaan", "Availability Calendar") },
    { href: "/owner/tenants", icon: Users, label: L("Penyewa", "Tenants") },
    { href: "/owner/invitations", icon: UserPlus, label: L("Jemputan Penyewa", "Tenant Invitations") },
    { href: "/owner/rental-payments", icon: Banknote, label: L("Bayaran Sewa", "Rental Payments") },
    { href: "/owner/homestay-payments", icon: CreditCard, label: L("Bayaran Homestay", "Homestay Payments") },
    { href: "/owner/agreements", icon: FileText, label: L("Perjanjian Sewaan", "Tenancy Agreements") },
    { href: "/owner/maintenance", icon: Wrench, label: L("Laporan Penyelenggaraan", "Maintenance Reports") },
    { href: "/owner/expenses", icon: Receipt, label: L("Perbelanjaan", "Expenses") },
    { href: "/owner/financial", icon: BarChart3, label: L("Laporan Kewangan", "Financial Reports") },
    { href: "/owner/contact-info", icon: Contact, label: L("Maklumat Hubungan", "Contact Information") },
    { href: "/owner/notifications", icon: Bell, label: L("Pemberitahuan", "Notifications") },
    ...(isAdmin ? [{ href: "/owner/users", icon: UserCog, label: L("Pengurusan Akaun", "User Management") }] : []),
    { href: "/owner/settings", icon: Settings, label: L("Tetapan", "Settings") },
  ];

  useEffect(() => setOpen(false), [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link key={item.href} href={item.href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${active ? "bg-[#145C43] text-white" : "text-[#CDE3D6] hover:bg-white/10"}`}>
            <item.icon size={17} />
            <span className="flex-1">{item.label}</span>
            {item.href === "/owner/notifications" && unread > 0 && (
              <span className="rounded-full bg-[#C5A46D] px-2 py-0.5 text-xs font-bold text-white">{unread}</span>
            )}
          </Link>
        );
      })}
      <button onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#CDE3D6] hover:bg-white/10">
        <LogOut size={17} /> {L("Log Keluar", "Logout")}
      </button>
    </nav>
  );

  return (
    <>
      <button className="fixed left-4 top-4 z-50 rounded-lg bg-[#145C43] p-2 text-white lg:hidden" onClick={() => setOpen(!open)}>
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#123D32] transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <Link href="/" className="flex h-16 items-center border-b border-white/10 px-4">
          <img src="/logo-horizontal.png" alt="D'Teratak Bak" className="h-9 w-auto rounded bg-white/95 p-0.5" />
        </Link>
        <div className="px-5 py-3 text-xs text-[#9FBFA9]">
          {L("Pemilik", "Owner")} · <span className="font-semibold text-[#C5A46D]">{fullName}</span>
        </div>
        {nav}
      </aside>
      <div className="lg:pl-64" />
    </>
  );
}
