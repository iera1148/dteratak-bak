import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtMYR, fmtDate } from "@/lib/i18n";
import { toCents, fromCents } from "@/lib/utils";
import StatusBadge from "@/components/StatusBadge";
import TenantActions from "@/components/TenantActions";
import { Users, Phone, Mail } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OwnerTenantsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const tenancies = await prisma.tenancy.findMany({
    where: { ownerId: user.id },
    include: {
      property: { select: { propertyName: true } },
      tenant: { select: { fullName: true, email: true, phone: true } },
      rentalCharges: true,
      rentalPayments: { where: { status: "VERIFIED" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_tenants", lang)}</h2>

      {tenancies.length === 0 ? (
        <div className="card p-10 text-center text-gray-500">
          <Users className="mx-auto mb-3" size={36} />
          {L("Tiada penyewa. Jana PIN jemputan untuk mendaftarkan penyewa.", "No tenants yet. Generate an invitation PIN to register a tenant.")}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {tenancies.map((tc) => {
            const verified = fromCents(tc.rentalPayments.reduce((s, p) => s + toCents(p.amount), 0));
            const due = fromCents(tc.rentalCharges.reduce((s, c) => s + toCents(c.amountDue), 0));
            const outstanding = Math.max(0, due - verified);
            return (
              <div key={tc.id} className="card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-[#123D32]">{tc.tenant?.fullName || tc.roomOrUnit || L("Menunggu pendaftaran", "Awaiting registration")}</h3>
                    <p className="text-sm text-gray-500">{tc.property.propertyName}{tc.roomOrUnit ? ` · ${tc.roomOrUnit}` : ""}</p>
                  </div>
                  <StatusBadge status={tc.status} lang={lang} />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-3 text-center text-sm">
                  <div className="rounded-lg bg-gray-50 p-2">
                    <p className="text-xs text-gray-500">{L("Sewa", "Rent")}</p>
                    <p className="font-bold">{fmtMYR(tc.monthlyRent)}</p>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2">
                    <p className="text-xs text-gray-500">{L("Hari akhir", "Due day")}</p>
                    <p className="font-bold">{tc.paymentDueDay}</p>
                  </div>
                  <div className="rounded-lg bg-red-50 p-2">
                    <p className="text-xs text-gray-500">{t("outstanding_balance", lang)}</p>
                    <p className="font-bold text-red-600">{fmtMYR(outstanding)}</p>
                  </div>
                </div>

                <div className="mt-3 text-sm text-gray-600">
                  <p>{L("Tempoh", "Period")}: {fmtDate(tc.tenancyStart, lang)} → {tc.tenancyEnd ? fmtDate(tc.tenancyEnd, lang) : "—"}</p>
                  {tc.tenant && (
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1"><Mail size={12} /> {tc.tenant.email}</span>
                      {tc.tenant.phone && <span className="inline-flex items-center gap-1"><Phone size={12} /> {tc.tenant.phone}</span>}
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-gray-100 pt-4">
                  <TenantActions lang={lang} tenancy={{
                    id: tc.id,
                    monthlyRent: tc.monthlyRent,
                    paymentDueDay: tc.paymentDueDay,
                    roomOrUnit: tc.roomOrUnit || "",
                    tenancyEnd: tc.tenancyEnd?.toISOString() || "",
                    status: tc.status,
                    tenantWhatsapp: tc.tenant?.phone || "",
                    tenantName: tc.tenant?.fullName || "",
                    propertyName: tc.property.propertyName,
                  }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
