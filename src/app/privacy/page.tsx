import { getLang } from "@/lib/api";
import PublicShell from "@/components/PublicShell";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const items = lang === "en"
    ? [
      "We collect only information necessary for bookings and tenancies: your name, email, phone number and booking details.",
      "Guest contact information is visible only to the relevant property owner. Tenant and owner records are protected by role-based access control.",
      "Payment receipts and tenancy agreements are stored in private storage and can only be accessed by authorised parties.",
      "Secure booking tracking links are unguessable and can be revoked by the owner. Do not share your tracking link publicly.",
      "We do not sell personal data. We do not process payments; payment instructions belong to property owners.",
      "You may request correction or removal of your personal information by contacting the platform support.",
    ]
    : [
      "Kami mengumpulkan hanya maklumat yang diperlukan untuk tempahan dan sewaan: nama, emel, nombor telefon dan butiran tempahan anda.",
      "Maklumat hubungan tetamu hanya kelihatan kepada pemilik properti berkaitan. Rekod penyewa dan pemilik dilindungi oleh kawalan akses berasaskan peranan.",
      "Resit bayaran dan perjanjian sewaan disimpan dalam storan peribadi dan hanya boleh diakses oleh pihak yang dibenarkan.",
      "Pautan penjejakan tempahan selamat tidak dapat diramal dan boleh dibatalkan oleh pemilik. Jangan kongsi pautan penjejakan anda secara terbuka.",
      "Kami tidak menjual data peribadi. Kami tidak memproses bayaran; arahan bayaran dimiliki oleh pemilik properti.",
      "Anda boleh memohon pembetulan atau pembuangan maklumat peribadi anda dengan menghubungi sokongan platform.",
    ];
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{L("Polisi Privasi", "Privacy Policy")}</h1>
        <div className="card mt-6 p-8">
          <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed text-gray-700">
            {items.map((it, i) => <li key={i}>{it}</li>)}
          </ul>
        </div>
      </div>
    </PublicShell>
  );
}
