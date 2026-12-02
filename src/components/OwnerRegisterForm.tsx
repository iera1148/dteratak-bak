"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function OwnerRegisterForm({ lang }: { lang: "bm" | "en" }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/auth/register-owner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.get("fullName"), email: form.get("email"), phone: form.get("phone"),
        password: form.get("password"), confirmPassword: form.get("confirmPassword"),
        businessName: form.get("businessName"), agreeTerms: form.get("agreeTerms") === "on",
        preferredLanguage: lang,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        EMAIL_TAKEN: L("Emel telah didaftarkan.", "Email already registered."),
        WEAK_PASSWORD: L("Kata laluan mesti sekurang-kurangnya 8 aksara dengan huruf dan nombor.", "Password must be at least 8 characters with letters and numbers."),
        PASSWORD_MISMATCH: L("Kata laluan tidak sepadan.", "Passwords do not match."),
        TERMS_REQUIRED: L("Sila persetujui terma dan syarat.", "Please agree to the terms and conditions."),
        MISSING_FIELDS: L("Sila lengkapkan semua medan wajib.", "Please complete all required fields."),
        INVALID_EMAIL: L("Format emel tidak sah.", "Invalid email format."),
      };
      setError(map[data.error] || L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again."));
      return;
    }
    router.push("/owner");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-md p-8">
      <div className="mb-6 flex items-center justify-between">
        <img src="/logo-stacked.png" alt="D'Teratak Bak" className="h-20 w-auto" />
        <LanguageSwitcher lang={lang} />
      </div>
      <h1 className="text-xl font-bold text-[#123D32]">{L("Daftar sebagai Pemilik", "Register as Owner")}</h1>

      <div className="mt-6 space-y-4">
        <div>
          <label className="label">{L("Nama penuh", "Full name")}</label>
          <input name="fullName" required className="input" />
        </div>
        <div>
          <label className="label">{L("Alamat emel", "Email address")}</label>
          <input name="email" type="email" required className="input" />
        </div>
        <div>
          <label className="label">{L("Nombor telefon", "Phone number")}</label>
          <input name="phone" required className="input" placeholder="0123456789" />
        </div>
        <div>
          <label className="label">{L("Nama perniagaan", "Business name")} ({L("pilihan", "optional")})</label>
          <input name="businessName" className="input" />
        </div>
        <div>
          <label className="label">{L("Kata laluan", "Password")}</label>
          <input name="password" type="password" required className="input" minLength={8} />
          <p className="mt-1 text-xs text-gray-400">{L("Sekurang-kurangnya 8 aksara dengan huruf dan nombor.", "At least 8 characters with letters and numbers.")}</p>
        </div>
        <div>
          <label className="label">{L("Sahkan kata laluan", "Confirm password")}</label>
          <input name="confirmPassword" type="password" required className="input" />
        </div>
        <label className="flex items-start gap-2 text-sm text-gray-600">
          <input type="checkbox" name="agreeTerms" required className="mt-1" />
          {L("Saya bersetuju dengan Terma dan Syarat serta Polisi Privasi.", "I agree to the Terms and Conditions and Privacy Policy.")}
        </label>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <button disabled={loading} className="btn-primary mt-6 w-full !py-3">
        {loading ? "..." : L("Daftar sebagai Pemilik", "Register as Owner")}
      </button>
      <p className="mt-4 text-center text-sm text-gray-500">
        {L("Sudah ada akaun?", "Already have an account?")} <a href="/login" className="font-semibold text-[#145C43] hover:underline">{L("Log masuk", "Login")}</a>
      </p>
    </form>
  );
}
