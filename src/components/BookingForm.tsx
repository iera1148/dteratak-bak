"use client";

import { useState } from "react";
import { fmtMYR } from "@/lib/i18n";

export default function BookingForm({
  propertyId, pricePerNight, cleaningFee, guestCapacity, minStay, lang,
}: {
  propertyId: string;
  pricePerNight: number;
  cleaningFee: number;
  guestCapacity: number;
  minStay: number;
  lang: "bm" | "en";
}) {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ ref: string; path: string; total: number; deposit: number } | null>(null);

  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const nights = checkIn && checkOut ? Math.max(0, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000)) : 0;
  const accommodation = nights * pricePerNight;
  const total = accommodation + (nights > 0 ? cleaningFee : 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId,
        guestName: form.get("guestName"),
        guestEmail: form.get("guestEmail"),
        guestPhone: form.get("guestPhone"),
        checkInDate: checkIn,
        checkOutDate: checkOut,
        numberOfAdults: adults,
        numberOfChildren: children,
        specialRequests: form.get("specialRequests"),
        preferredLanguage: lang,
        agreeTerms: form.get("agreeTerms") === "on",
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        MISSING_FIELDS: L("Sila lengkapkan semua medan wajib.", "Please complete all required fields."),
        INVALID_EMAIL: L("Format emel tidak sah.", "Invalid email format."),
        INVALID_DATES: L("Tarikh daftar masuk/keluar tidak sah.", "Invalid check-in/check-out dates."),
        CAPACITY_EXCEEDED: L("Bilangan tetamu melebihi kapasiti.", "Number of guests exceeds capacity."),
        MIN_STAY: L(`Penginapan minimum ${minStay} malam.`, `Minimum stay is ${minStay} night(s).`),
        NOT_AVAILABLE: L("Tarikh yang dipilih tidak tersedia.", "Selected dates are not available."),
        PENDING_EXISTS: L("Terdapat permohonan lain untuk tarikh ini. Sila cuba tarikh lain atau hubungi pemilik.", "Another request exists for these dates. Try different dates or contact the owner."),
        TERMS_REQUIRED: L("Sila persetujui terma tempahan.", "Please agree to the booking terms."),
        RATE_LIMITED: L("Terlalu banyak percubaan. Sila cuba lagi dalam satu minit.", "Too many attempts. Please try again in a minute."),
        INVALID_PHONE: L("Nombor telefon tidak sah. Guna format Malaysia, cth. 0123456789.", "Invalid phone number. Use a Malaysian format, e.g. 0123456789."),
        NOT_FOUND: L("Homestay tidak dijumpai atau tidak lagi menerima tempahan.", "Homestay not found or no longer accepting bookings."),
        SERVER_ERROR: L("Permohonan tidak dapat dihantar buat masa ini. Maklumat anda masih dalam borang. Sila cuba lagi.", "Submission temporarily unavailable. Your information is still in the form. Please try again."),
      };
      setError(map[data.error] || L("Permohonan tempahan tidak dapat dihantar. Maklumat anda masih dalam borang. Sila cuba lagi.", "Submission failed. Your information is still in the form. Please try again."));
      return;
    }
    setSuccess({ ref: data.bookingReference, path: data.trackingPath, total: data.total, deposit: data.requiredDeposit });
  }

  if (success) {
    return (
      <div className="card border-2 border-[#145C43] p-6">
        <h3 className="text-lg font-bold text-[#145C43]">{L("Permohonan Tempahan Diterima", "Booking Request Received")}</h3>
        <p className="mt-2 text-sm text-gray-600">
          {L(
            "Tempahan anda masih menunggu kelulusan pemilik. Sila simpan pautan penjejakan yang selamat ini untuk menyemak status tempahan anda.",
            "Your booking is awaiting owner approval. Save this secure tracking link to check your booking status."
          )}
        </p>
        <p className="mt-3 rounded-lg bg-[#E8F4EC] p-3 font-mono text-lg font-bold text-[#123D32]">{success.ref}</p>
        <p className="mt-4 break-all rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">{success.path}</p>
        <div className="mt-4 flex gap-2">
          <a href={success.path} className="btn-primary">{L("Buka Halaman Penjejakan", "Open Tracking Page")}</a>
          <button
            className="btn-outline"
            onClick={() => navigator.clipboard.writeText(window.location.origin + success.path)}
          >
            {L("Salin Pautan", "Copy Link")}
          </button>
        </div>
        <p className="mt-3 text-sm text-gray-500">
          {L("Jumlah: ", "Total: ")}<b>{fmtMYR(success.total)}</b> · {L("Deposit diperlukan: ", "Required deposit: ")}<b>{fmtMYR(success.deposit)}</b>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card p-6">
      <h3 className="text-lg font-bold text-[#123D32]">{L("Borang Tempahan", "Booking Form")}</h3>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label className="label">{L("Tarikh daftar masuk", "Check-in date")}</label>
          <input type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="input" min={new Date().toISOString().split("T")[0]} />
        </div>
        <div>
          <label className="label">{L("Tarikh daftar keluar", "Check-out date")}</label>
          <input type="date" required value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="input" min={checkIn || new Date().toISOString().split("T")[0]} />
        </div>
        <div>
          <label className="label">{L("Orang dewasa", "Adults")}</label>
          <input type="number" min={1} max={guestCapacity} value={adults} onChange={(e) => setAdults(parseInt(e.target.value) || 1)} className="input" />
        </div>
        <div>
          <label className="label">{L("Kanak-kanak", "Children")}</label>
          <input type="number" min={0} max={guestCapacity} value={children} onChange={(e) => setChildren(parseInt(e.target.value) || 0)} className="input" />
        </div>
        <div className="col-span-2">
          <label className="label">{L("Nama tetamu", "Guest full name")}</label>
          <input name="guestName" required className="input" />
        </div>
        <div className="col-span-2">
          <label className="label">{L("Emel tetamu", "Guest email")}</label>
          <input name="guestEmail" type="email" required className="input" />
        </div>
        <div className="col-span-2">
          <label className="label">{L("Telefon tetamu", "Guest phone")}</label>
          <input name="guestPhone" required className="input" placeholder="0123456789" />
        </div>
        <div className="col-span-2">
          <label className="label">{L("Permintaan khas", "Special requests")} ({L("pilihan", "optional")})</label>
          <textarea name="specialRequests" rows={2} className="input" />
        </div>
      </div>

      {nights > 0 && (
        <div className="mt-4 space-y-1 rounded-lg bg-[#E8F4EC] p-4 text-sm">
          <div className="flex justify-between"><span>{L("Harga semalam", "Nightly rate")}</span><span>{fmtMYR(pricePerNight)}</span></div>
          <div className="flex justify-between"><span>{L("Bilangan malam", "Nights")}</span><span>{nights}</span></div>
          {cleaningFee > 0 && <div className="flex justify-between"><span>{L("Yuran pembersihan", "Cleaning fee")}</span><span>{fmtMYR(cleaningFee)}</span></div>}
          <div className="flex justify-between border-t border-[#145C43]/20 pt-1 font-bold"><span>{L("Jumlah keseluruhan", "Total")}</span><span>{fmtMYR(total)}</span></div>
        </div>
      )}

      <label className="mt-4 flex items-start gap-2 text-sm text-gray-600">
        <input type="checkbox" name="agreeTerms" required className="mt-1" />
        {L("Saya bersetuju dengan terma tempahan dan polisi pembatalan.", "I agree to the booking terms and cancellation policy.")}
      </label>

      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <button type="submit" disabled={loading} className="btn-primary mt-4 w-full !py-3">
        {loading ? L("Sedang menghantar...", "Submitting...") : L("Hantar Tempahan", "Submit Booking")}
      </button>
    </form>
  );
}
