import { getLang } from "@/lib/api";
import PublicShell from "@/components/PublicShell";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-2xl font-bold text-[#123D32] md:text-3xl">{L("Hubungi Kami", "Contact Us")}</h1>
        <div className="card mt-6 p-8">
          <p className="text-gray-700">
            {L(
              "D'Teratak Bak ialah platform digital untuk tempahan homestay dan pengurusan sewaan kediaman di Malaysia. Untuk pertanyaan mengenai homestay tertentu, sila hubungi pemilik secara langsung melalui halaman homestay tersebut.",
              "D'Teratak Bak is a digital platform for homestay reservations and residential rental management in Malaysia. For enquiries about a specific homestay, please contact its owner directly through the homestay's detail page."
            )}
          </p>
          <p className="mt-4 text-gray-700">
            {L(
              "Untuk pertanyaan berkaitan akaun, tempahan atau sokongan teknikal, sila hubungi pasukan sokongan kami melalui e-mel.",
              "For account, booking or technical support enquiries, please reach our support team via email."
            )}
          </p>
          <p className="mt-6 rounded-lg bg-[#E8F4EC] p-4 text-sm text-[#145C43]">
            {L("D'Teratak Bak — Tempat Selesa, Urusan Lebih Mudah.", "D'Teratak Bak — Tempat Selesa, Urusan Lebih Mudah.")}
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
