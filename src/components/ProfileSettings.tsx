"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function ProfileSettings({
  lang, user,
}: {
  lang: "bm" | "en";
  user: { fullName: string; email: string; phone: string | null; preferredLanguage: string };
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const payload: Record<string, unknown> = {
      fullName: form.get("fullName"), phone: form.get("phone"), preferredLanguage: form.get("preferredLanguage"),
    };
    const newPw = String(form.get("newPassword") || "");
    if (newPw) {
      payload.currentPassword = form.get("currentPassword");
      payload.newPassword = newPw;
    }
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        INVALID_CREDENTIALS: L("Kata laluan semasa tidak betul.", "Current password is incorrect."),
        WEAK_PASSWORD: L("Kata laluan mesti sekurang-kurangnya 8 aksara dengan huruf dan nombor.", "Password must be at least 8 characters with letters and numbers."),
        UNAUTHORIZED: L("Akses tidak dibenarkan.", "Unauthorized."),
      };
      setError(map[data.error] || L("Ralat berlaku.", "An error occurred."));
      return;
    }
    setMessage(L("Profil disimpan.", "Profile saved."));
    if (form.get("preferredLanguage") !== lang) {
      document.cookie = `dtb_lang=${form.get("preferredLanguage")}; path=/; max-age=${365 * 86400}`;
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card max-w-lg space-y-4 p-6">
      <h2 className="font-bold text-[#123D32]">{L("Tetapan Profil", "Profile Settings")}</h2>
      <div>
        <label className="label">{L("Nama penuh", "Full name")}</label>
        <input name="fullName" defaultValue={user.fullName} className="input" required />
      </div>
      <div>
        <label className="label">{L("Alamat emel", "Email address")}</label>
        <input value={user.email} disabled className="input bg-gray-50 text-gray-500" />
      </div>
      <div>
        <label className="label">{L("Nombor telefon", "Phone number")}</label>
        <input name="phone" defaultValue={user.phone || ""} className="input" />
      </div>
      <div>
        <label className="label">{L("Bahasa pilihan", "Preferred language")}</label>
        <select name="preferredLanguage" defaultValue={user.preferredLanguage} className="input">
          <option value="bm">Bahasa Melayu</option>
          <option value="en">English</option>
        </select>
      </div>

      <div className="border-t border-gray-100 pt-4">
        <h3 className="mb-3 flex items-center gap-2 font-bold text-[#123D32]"><Lock size={15} /> {L("Tukar Kata Laluan", "Change Password")}</h3>
        <div className="space-y-3">
          <div><label className="label">{L("Kata laluan semasa", "Current password")}</label><input name="currentPassword" type="password" className="input" /></div>
          <div><label className="label">{L("Kata laluan baharu", "New password")}</label><input name="newPassword" type="password" className="input" /></div>
        </div>
      </div>

      {message && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={saving} className="btn-primary">{saving ? "..." : L("Simpan Perubahan", "Save Changes")}</button>
    </form>
  );
}
