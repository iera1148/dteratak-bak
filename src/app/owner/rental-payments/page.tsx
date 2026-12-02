import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtMYR, fmtDate } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import RentalPaymentActions from "@/components/RentalPaymentActions";
import { Banknote } from "lucide-react";

export const dynamic = "force-dynamic";

const CATEGORY_LABELS: Record<string, [string, string]> = {
  RENT: ["Sewa bulanan", "Monthly rent"],
  ELECTRICITY: ["Elektrik", "Electricity"],
  WATER: ["Air", "Water"],
  INTERNET: ["Internet", "Internet"],
  MAINTENANCE: ["Penyelenggaraan", "Maintenance"],
  DEPOSIT: ["Deposit sewa", "Rental deposit"],
  OTHER: ["Lain-lain", "Other"],
};

export default async function OwnerRentalPaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const payments = await prisma.rentalPayment.findMany({
    where: { ownerId: user.id, ...(status && status !== "ALL" ? { status } : {}) },
    include: {
      tenancy: { include: { tenant: { select: { fullName: true } }, property: { select: { propertyName: true } } } },
      rentalCharge: { select: { category: true, billingPeriod: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const filters = ["ALL", "SUBMITTED", "VERIFIED", "REJECTED"];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_rental_payments", lang)}</h2>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <a key={f} href={`/owner/rental-payments?status=${f}`}
            className={`rounded-full px-3 py-1 text-sm ${(status || "ALL") === f ? "bg-[#145C43] text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}>
            {f === "ALL" ? t("all", lang) : <StatusBadge status={f} lang={lang} />}
          </a>
        ))}
      </div>

      {payments.length === 0 ? (
        <div className="card p-10 text-center text-gray-500"><Banknote className="mx-auto mb-3" size={36} /> {L("Tiada bayaran sewa.", "No rental payments.")}</div>
      ) : (
        <div className="space-y-3">
          {payments.map((p) => {
            const cat = p.rentalCharge ? CATEGORY_LABELS[p.rentalCharge.category] : null;
            return (
              <div key={p.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#123D32]">{p.tenancy.tenant?.fullName || "-"} <span className="text-sm font-normal text-gray-400">· {p.tenancy.property.propertyName}</span></p>
                    <p className="text-sm text-gray-500">
                      {cat ? `${cat[lang === "en" ? 1 : 0]}${p.rentalCharge?.billingPeriod ? ` · ${p.rentalCharge.billingPeriod}` : ""}` : "-"} · {L("Tarikh bayar", "Paid")}: {fmtDate(p.paymentDate, lang)}
                      {p.transactionReference ? ` · ${p.transactionReference}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#123D32]">{fmtMYR(p.amount)}</p>
                    <div className="mt-1"><StatusBadge status={p.status === "SUBMITTED" ? "SUBMITTED" : p.status} lang={lang} /></div>
                  </div>
                </div>
                <div className="mt-3 border-t border-gray-100 pt-3">
                  <RentalPaymentActions
                    lang={lang}
                    payment={{
                      id: p.id, amount: p.amount, paymentDate: p.paymentDate.toISOString(),
                      paymentMethod: p.paymentMethod, status: p.status,
                      transactionReference: p.transactionReference, ownerRemarks: p.ownerRemarks,
                      receiptStoragePath: p.receiptStoragePath,
                      tenantName: p.tenancy.tenant?.fullName || "-", propertyName: p.tenancy.property.propertyName,
                      chargeCategory: p.rentalCharge?.category || null, billingPeriod: p.rentalCharge?.billingPeriod || null,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
