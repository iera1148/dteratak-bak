"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function LoginForm({ lang }: { lang: "bm" | "en" }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error === "INVALID_CREDENTIALS" ? L("Emel atau kata laluan tidak sah.", "Invalid email or password.") : L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again."));
      return;
    }
    router.push(data.role === "OWNER" ? "/owner" : "/tenant");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-md p-8">
      <div className="mb-6 flex items-center justify-between">
        <img src="/logo-stacked.png" alt="D'Teratak Bak" className="h-20 w-auto" />
        <LanguageSwitcher lang={lang} />
      </div>
      <h1 className="text-xl font-bold text-[#123D32]">{L("Log Masuk", "Login")}</h1>
      <p className="mt-1 text-sm text-gray-500">{L("Masuk ke akaun pemilik atau penyewa anda.", "Sign in to your owner or tenant account.")}</p>

      <div className="mt-6 space-y-4">
        <div>
          <label className="label">{L("Alamat emel", "Email address")}</label>
          <input name="email" type="email" required className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label">{L("Kata laluan", "Password")}</label>
          <div className="relative">
            <input name="password" type={show ? "text" : "password"} required className="input pr-10" autoComplete="current-password" />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <button disabled={loading} className="btn-primary mt-6 w-full !py-3">
        <LogIn size={16} /> {loading ? "..." : L("Log Masuk", "Login")}
      </button>

      <p className="mt-4 text-center text-sm text-gray-500">
        {L("Belum ada akaun?", "Don't have an account?")}{" "}
        <a href="/access" className="font-semibold text-[#145C43] hover:underline">{L("Daftar di sini", "Register here")}</a>
      </p>
    </form>
  );
}
