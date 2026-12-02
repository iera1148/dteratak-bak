import { getLang } from "@/lib/api";
import PublicShell from "@/components/PublicShell";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const items = lang === "en"
    ? [
      "D'Teratak Bak is a platform that connects guests with homestay owners and helps owners manage residential rentals.",
      "Bookings are requests until approved and paid for according to the owner's payment policy. Booking status and payment status are tracked separately.",
      "Payments are made directly to property owners via DuitNow QR, bank transfer or cash (where enabled). D'Teratak Bak does not process payments on behalf of owners.",
      "Guests are responsible for reviewing the booking terms and cancellation policy of each property before submitting a booking request.",
      "Tenants register using an invitation PIN issued by their property owner. PINs are single-use and expire after the configured period.",
      "Users must provide accurate information and use the platform lawfully and respectfully.",
    ]
    : [
      "D'Teratak Bak ialah platform yang menghubungkan tetamu dengan pemilik homestay dan membantu pemilik menguruskan sewaan kediaman.",
      "Tempahan adalah permohonan sehingga diluluskan dan dibayar mengikut polisi bayaran pemilik. Status tempahan dan status bayaran direkodkan secara berasingan.",
      "Bayaran dibuat secara langsung kepada pemilik properti melalui DuitNow QR, pindahan bank atau tunai (jika diaktifkan). D'Teratak Bak tidak memproses bayaran bagi pihak pemilik.",
      "Tetamu bertanggungjawab menyemak terma tempahan dan polisi pembatalan setiap properti sebelum menghantar permohonan tempahan.",
      "Penyewa mendaftar menggunakan PIN jemputan yang dikeluarkan oleh pemilik properti. PIN adalah sekali guna dan luput selepas tempoh yang ditetapkan.",
      "Pengguna mesti memberikan maklumat yang tepat dan menggunakan platform secara sah dan berhemah.",
    ];
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{L("Terma dan Syarat", "Terms and Conditions")}</h1>
        <div className="card mt-6 p-8">
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-gray-700">
            {items.map((it, i) => <li key={i}>{it}</li>)}
          </ol>
        </div>
      </div>
    </PublicShell>
  );
}
