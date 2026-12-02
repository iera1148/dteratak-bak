import type { Metadata } from "next";
import "./globals.css";
import { LANG_COOKIE } from "@/lib/utils";
import { cookies } from "next/headers";

export const metadata: Metadata = {
  title: "D'Teratak Bak — Tempat Selesa, Urusan Lebih Mudah.",
  description: "Platform penginapan Malaysia: tempahan homestay dan pengurusan sewa kediaman dalam satu aplikasi.",
  icons: { icon: "/favicon.png", apple: "/icon.png" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const lang = jar.get(LANG_COOKIE)?.value === "en" ? "en" : "bm";
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
