"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LanguageSwitcher from "@/components/LanguageSwitcher";

type Phase = "pin" | "details" | "done";

export default function TenantRegisterForm({
  lang,
  prefill,
}: {
  lang: "bm" | "en";
  prefill?: { invitationId: string; propertyName: string; monthlyRent: number };
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(prefill ? "details" : "pin");
  const [pin, setPin] = useState("");
  const [invitation, setInvitation] = useState<{ invitationId: string; propertyName: string; monthlyRent: number } | null>(prefill || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  function mapError(code: string): string {
    const map: Record<string, string> = {
      PIN_INVALID: L("PIN tidak sah atau telah luput.", "Invalid or expired PIN."),
      PIN_USED: L("PIN telah digunakan.", "PIN has already been used."),
      PIN_REVOKED: L("PIN telah dibatalkan.", "PIN has been revoked."),
      PIN_EXPIRED: L("PIN telah luput tempoh.", "PIN has expired."),
      PIN_RATE_LIMITED: L("Terlalu banyak percubaan. Sila cuba lagi nanti.", "Too many attempts. Please try again later."),
      EMAIL_MISMATCH: L("Emel tidak sepadan dengan jemputan ini.", "Email does not match this invitation."),
      EMAIL_TAKEN: L("Emel telah didaftarkan.", "Email already registered."),
      WEAK_PASSWORD: L("Kata laluan mesti sekurang-kurangnya 8 aksara dengan huruf dan nombor.", "Password must be at least 8 characters with letters and numbers."),
      PASSWORD_MISMATCH: L("Kata laluan tidak sepadan.", "Passwords do not match."),
      TERMS_REQUIRED: L("Sila persetujui terma dan syarat.", "Please agree to the terms and conditions."),
      MISSING_FIELDS: L("Sila lengkapkan semua medan wajib.", "Please complete all required fields."),
      INVALID_EMAIL: L("Format emel tidak sah.", "Invalid email format."),
    };
    return map[code] || L("Ralat berlaku. Sila cuba lagi.", "An error occurred. Please try again.");
  }

  async function verifyPin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/register-tenant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, email: "" }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(mapError(data.error));
      return;
    }
    setInvitation({ invitationId: data.invitationId, propertyName: data.propertyName, monthlyRent: data.monthlyRent });
    setPhase("details");
  }

  async function register(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/auth/register-tenant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pin,
        invitationId: invitation?.invitationId,
        fullName: form.get("fullName"), email: form.get("email"), phone: form.get("phone"),
        password: form.get("password"), confirmPassword: form.get("confirmPassword"),
        agreeTerms: form.get("agreeTerms") === "on", preferredLanguage: lang,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(mapError(data.error));
      return;
    }
    router.push("/tenant");
    router.refresh();
  }

  return (
    <div className="card w-full max-w-md p-8">
      <div className="mb-6 flex items-center justify-between">
        <img src="/logo-stacked.png" alt="D'Teratak Bak" className="h-20 w-auto" />
        <LanguageSwitcher lang={lang} />
      </div>

      {phase === "pin" && (
        <form onSubmit={verifyPin}>
          <h1 className="text-xl font-bold text-[#123D32]">{L("Pendaftaran Penyewa", "Tenant Registration")}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {L("Masukkan 6-digit PIN jemputan daripada pemilik anda.", "Enter the 6-digit invitation PIN from your property owner.")}
          </p>
          <label className="label mt-6">{L("Kod PIN Jemputan", "Invitation PIN")}</label>
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            className="input text-center font-mono text-2xl tracking-[0.5em]"
            placeholder="••••••"
            required
          />
          {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={loading || pin.length !== 6} className="btn-primary mt-6 w-full !py-3">
            {loading ? "..." : L("Sahkan PIN", "Verify PIN")}
          </button>
        </form>
      )}

      {phase === "details" && invitation && (
        <form onSubmit={register}>
          <h1 className="text-xl font-bold text-[#123D32]">{L("Pendaftaran Penyewa", "Tenant Registration")}</h1>
          <div className="mt-4 rounded-lg bg-[#E8F4EC] p-4 text-sm">
            <p><b>{L("Properti", "Property")}:</b> {invitation.propertyName}</p>
            <p><b>{L("Sewa bulanan", "Monthly rent")}:</b> RM{invitation.monthlyRent.toFixed(2)}</p>
          </div>
          <div className="mt-4 space-y-4">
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
              <input name="phone" required className="input" />
            </div>
            <div>
              <label className="label">{L("Kata laluan", "Password")}</label>
              <input name="password" type="password" required className="input" minLength={8} />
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
            {loading ? "..." : L("Daftar sebagai Penyewa", "Register as Tenant")}
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-sm text-gray-500">
        {L("Sudah ada akaun?", "Already have an account?")} <a href="/login" className="font-semibold text-[#145C43] hover:underline">{L("Log masuk", "Login")}</a>
      </p>
    </div>
  );
}
