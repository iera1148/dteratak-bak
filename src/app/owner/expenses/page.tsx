import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtMYR } from "@/lib/i18n";
import { toCents, fromCents } from "@/lib/utils";
import ExpenseManager from "@/components/ExpenseManager";

export const dynamic = "force-dynamic";

export default async function OwnerExpensesPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, status: { not: "ARCHIVED" } },
    select: { id: true, propertyName: true },
  });
  const expenses = await prisma.expense.findMany({
    where: { ownerId: user.id },
    include: { property: { select: { propertyName: true } } },
    orderBy: { expenseDate: "desc" },
  });
  const total = fromCents(expenses.reduce((s, e) => s + toCents(e.amount), 0));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#123D32]">{t("od_expenses", lang)}</h2>
        <span className="badge bg-red-50 text-red-700">{t("fin_total_expenses", lang)}: {fmtMYR(total)}</span>
      </div>
      <ExpenseManager
        lang={lang}
        properties={properties}
        expenses={expenses.map((e) => ({
          id: e.id, category: e.category, description: e.description, amount: e.amount,
          expenseDate: e.expenseDate.toISOString(), attachmentStoragePath: e.attachmentStoragePath,
          propertyName: e.property.propertyName,
        }))}
      />
    </div>
  );
}
