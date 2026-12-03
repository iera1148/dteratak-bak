import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtMYR } from "@/lib/i18n";
import { toCents, fromCents } from "@/lib/utils";
import FinancialFilters from "@/components/FinancialFilters";
import dynamicImport from "next/dynamic";

const FinancialCharts = dynamicImport(() => import("@/components/FinancialCharts"), {
  loading: () => <div className="grid gap-6 lg:grid-cols-2"><div className="card h-[320px] animate-pulse rounded-xl" /><div className="card h-[320px] animate-pulse rounded-xl" /></div>,
});

export const dynamic = "force-dynamic";

export default async function OwnerFinancialPage({
  searchParams,
}: {
  searchParams: Promise<{ propertyId?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, status: { not: "ARCHIVED" } },
    select: { id: true, propertyName: true, propertyType: true },
  });
  const propIds = (sp.propertyId ? properties.filter((p) => p.id === sp.propertyId) : properties).map((p) => p.id);
  const propNames = new Map(properties.map((p) => [p.id, p.propertyName]));

  const from = sp.from ? new Date(sp.from) : new Date(new Date().getFullYear(), 0, 1);
  const to = sp.to ? new Date(`${sp.to}T23:59:59`) : new Date();

  const [homestayPayments, rentalPayments, expenses, refunds, depositCharges] = await Promise.all([
    prisma.homestayPayment.findMany({
      where: { paymentStatus: "VERIFIED", verifiedAt: { gte: from, lte: to }, booking: { ownerId: user.id, propertyId: { in: propIds } } },
      select: { paymentAmount: true, verifiedAt: true },
    }),
    prisma.rentalPayment.findMany({
      where: { status: "VERIFIED", verifiedAt: { gte: from, lte: to }, ownerId: user.id, propertyId: { in: propIds } },
      select: { amount: true, verifiedAt: true, rentalCharge: { select: { category: true } } },
    }),
    prisma.expense.findMany({
      where: { ownerId: user.id, propertyId: { in: propIds }, expenseDate: { gte: from, lte: to } },
      select: { amount: true, expenseDate: true },
    }),
    prisma.bookingRefund.aggregate({
      where: { refundStatus: "REFUNDED", booking: { ownerId: user.id, propertyId: { in: propIds } }, processedAt: { gte: from, lte: to } },
      _sum: { refundAmount: true },
    }),
    prisma.rentalPayment.aggregate({
      where: { status: "VERIFIED", ownerId: user.id, rentalCharge: { category: "DEPOSIT" } },
      _sum: { amount: true },
    }),
  ]);

  let homestayIncome = 0, rentalIncome = 0, utilityIncome = 0;
  for (const p of homestayPayments) homestayIncome += p.paymentAmount;
  for (const p of rentalPayments) {
    const cat = p.rentalCharge?.category;
    if (cat === "ELECTRICITY" || cat === "WATER" || cat === "INTERNET") utilityIncome += p.amount;
    else if (cat === "DEPOSIT") continue;
    else rentalIncome += p.amount;
  }
  const totalExpenses = fromCents(expenses.reduce((s, e) => s + toCents(e.amount), 0));
  const totalRefunds = refunds._sum.refundAmount || 0;
  const depositsHeld = depositCharges._sum.amount || 0;
  const netCashFlow = homestayIncome + rentalIncome + utilityIncome - totalExpenses;

  // monthly series for charts (last 12 months)
  const months: { key: string; label: string; homestay: number; rental: number; expense: number }[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const label = d.toLocaleDateString(lang === "en" ? "en-MY" : "ms-MY", { month: "short" });
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label, homestay: 0, rental: 0, expense: 0 });
  }
  for (const p of homestayPayments) {
    if (!p.verifiedAt) continue;
    const k = `${p.verifiedAt.getFullYear()}-${p.verifiedAt.getMonth()}`;
    const m = months.find((x) => x.key === k);
    if (m) m.homestay += p.paymentAmount;
  }
  // unchanged loop logic below still works with selected fields
  for (const p of rentalPayments) {
    if (!p.verifiedAt) continue;
    const k = `${p.verifiedAt.getFullYear()}-${p.verifiedAt.getMonth()}`;
    const m = months.find((x) => x.key === k);
    if (m && p.rentalCharge?.category !== "DEPOSIT") m.rental += p.amount;
  }
  for (const e of expenses) {
    const k = `${e.expenseDate.getFullYear()}-${e.expenseDate.getMonth()}`;
    const m = months.find((x) => x.key === k);
    if (m) m.expense += e.amount;
  }

  const stats = [
    { label: t("fin_total_homestay_income", lang), value: fmtMYR(homestayIncome), cls: "text-emerald-600" },
    { label: t("fin_total_rental_income", lang), value: fmtMYR(rentalIncome), cls: "text-teal-600" },
    { label: L("Pendapatan utiliti", "Utility income"), value: fmtMYR(utilityIncome), cls: "text-blue-600" },
    { label: t("fin_total_expenses", lang), value: `-${fmtMYR(totalExpenses)}`, cls: "text-red-600" },
    { label: t("fin_refunds", lang), value: `-${fmtMYR(totalRefunds)}`, cls: "text-orange-600" },
    { label: t("net_cash_flow", lang), value: fmtMYR(netCashFlow), cls: netCashFlow >= 0 ? "text-emerald-700" : "text-red-700" },
    { label: t("fin_deposits_held", lang), value: fmtMYR(depositsHeld), cls: "text-gray-500" },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_financial", lang)}</h2>
      <FinancialFilters lang={lang} properties={properties} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <p className="text-xs font-medium text-gray-500">{s.label}</p>
            <p className={`mt-1.5 text-lg font-bold ${s.cls}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <FinancialCharts
        lang={lang}
        months={months}
        totals={{ homestay: homestayIncome, rental: rentalIncome, utility: utilityIncome, expenses: totalExpenses }}
      />
    </div>
  );
}
