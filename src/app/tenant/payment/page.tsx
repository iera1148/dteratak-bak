import { getTenantContext } from "@/lib/tenant-context";
import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { toCents } from "@/lib/utils";
import TenantPaymentForm from "@/components/TenantPaymentForm";

export const dynamic = "force-dynamic";

export default async function TenantPaymentPage() {
  const ctx = await getTenantContext();
  if (!ctx) return null;
  const { tenancy } = ctx;
  const lang = await getLang();

  if (!tenancy) {
    return <div className="card p-10 text-center text-gray-500">No active tenancy</div>;
  }

  const paidByCharge = new Map<string, number>();
  for (const p of tenancy.rentalPayments.filter((p) => p.status === "VERIFIED" && p.rentalChargeId)) {
    paidByCharge.set(p.rentalChargeId!, (paidByCharge.get(p.rentalChargeId!) || 0) + p.amount);
  }

  const openCharges = tenancy.rentalCharges
    .filter((c) => ["PENDING", "PARTIALLY_PAID", "OVERDUE"].includes(c.status) && (c.published ?? true))
    .map((c) => ({
      id: c.id, category: c.category, description: c.description, billingPeriod: c.billingPeriod,
      amountDue: c.amountDue, dueDate: c.dueDate.toISOString(), status: c.status,
      paidSoFar: paidByCharge.get(c.id) || 0,
      outstanding: Math.max(0, Math.round((c.amountDue - (paidByCharge.get(c.id) || 0)) * 100) / 100),
      notes: c.notes,
    }));

  const setting = await prisma.ownerPaymentSetting.findUnique({ where: { propertyId: tenancy.propertyId } });

  return (
    <TenantPaymentForm
      lang={lang}
      charges={openCharges}
      instructions={setting ? {
        bankName: setting.bankName, accountHolderName: setting.accountHolderName,
        bankAccountNumber: setting.bankAccountNumber, duitnowQrStoragePath: setting.duitnowQrStoragePath,
        paymentInstructions: setting.paymentInstructions,
      } : null}
    />
  );
}
