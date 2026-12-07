import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtDate } from "@/lib/i18n";
import InviteTenantForm from "@/components/InviteTenantForm";
import RevokeInvitationButton from "@/components/RevokeInvitationButton";
import DeletePinButton from "@/components/DeletePinButton";
import StatusBadge from "@/components/StatusBadge";
import { UserPlus } from "lucide-react";

export const dynamic = "force-dynamic";

function invitationStatus(inv: { usedAt: Date | null; revokedAt: Date | null; pinExpiresAt: Date }): string {
  if (inv.usedAt) return "USED";
  if (inv.revokedAt) return "REVOKED";
  if (inv.pinExpiresAt < new Date()) return "EXPIRED";
  return "ACTIVE";
}

export default async function OwnerInvitationsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, propertyType: "RENTAL", status: { not: "ARCHIVED" } },
    select: { id: true, propertyName: true, address: true, city: true, state: true, status: true },
  });
  const activeTenancyByProperty = new Set(
    (await prisma.tenancy.findMany({ where: { ownerId: user.id, status: "ACTIVE" }, select: { propertyId: true } })).map((t) => t.propertyId)
  );
  const business = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });
  // invitation summary
  const now = new Date();
  const allInv = await prisma.tenantInvitation.findMany({ where: { ownerId: user.id }, select: { usedAt: true, revokedAt: true, pinExpiresAt: true } });
  const summary = {
    active: allInv.filter((i) => !i.usedAt && !i.revokedAt && i.pinExpiresAt > now).length,
    used: allInv.filter((i) => i.usedAt).length,
    expired: allInv.filter((i) => !i.usedAt && !i.revokedAt && i.pinExpiresAt <= now).length,
  };
  const invitations = await prisma.tenantInvitation.findMany({
    where: { ownerId: user.id },
    include: { property: { select: { propertyName: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_invitations", lang)}</h2>

      <div className="grid grid-cols-3 gap-4">
        <div className="card p-4"><p className="text-xs text-gray-500">{lang === "en" ? "Active invitations" : "Jemputan aktif"}</p><p className="mt-1 text-xl font-bold text-emerald-700">{summary.active}</p></div>
        <div className="card p-4"><p className="text-xs text-gray-500">{lang === "en" ? "Registered tenants" : "Penyewa berjaya mendaftar"}</p><p className="mt-1 text-xl font-bold text-[#123D32]">{summary.used}</p></div>
        <div className="card p-4"><p className="text-xs text-gray-500">{lang === "en" ? "Expired invitations" : "Jemputan luput"}</p><p className="mt-1 text-xl font-bold text-amber-700">{summary.expired}</p></div>
      </div>

      {properties.length === 0 ? (
        <div className="card p-6 text-sm text-gray-600">
          {L("Tambah properti jenis Sewa Kediaman dahulu untuk menjemput penyewa.", "Add a Residential Rental property first to invite tenants.")}
        </div>
      ) : (
        <InviteTenantForm
          lang={lang}
          properties={properties.map((p) => ({
            id: p.id,
            propertyName: `${p.propertyName}${activeTenancyByProperty.has(p.id) ? ` (${lang === "en" ? "occupied" : "diduduki"})` : ""}`,
            propertyAddress: `${p.address}, ${p.city}, ${p.state}`,
            occupancyStatus: p.status,
          }))}
          ownerInfo={{ name: user.fullName, phone: user.phone || "" }}
        />
      )}

      <div className="card p-5">
        <h3 className="font-bold text-[#123D32]">{L("Sejarah Jemputan", "Invitation History")}</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="table-th">{L("Penyewa", "Tenant")}</th>
                <th className="table-th">{L("Properti", "Property")}</th>
                <th className="table-th">{L("Dicipta", "Created")}</th>
                <th className="table-th">{L("Luput", "Expires")}</th>
                <th className="table-th">{t("status", lang)}</th>
                <th className="table-th">{t("actions", lang)}</th>
              </tr>
            </thead>
            <tbody>
              {invitations.map((inv) => {
                const st = invitationStatus(inv);
                return (
                  <tr key={inv.id} className="border-b border-gray-50">
                    <td className="table-td font-medium">{inv.intendedTenantName}</td>
                    <td className="table-td">{inv.property.propertyName}</td>
                    <td className="table-td text-xs">{fmtDate(inv.createdAt, lang)}</td>
                    <td className="table-td text-xs">{fmtDate(inv.pinExpiresAt, lang)}</td>
                    <td className="table-td"><StatusBadge status={st} lang={lang} /></td>
                    <td className="table-td">
                      <div className="flex flex-wrap gap-1">
                        {st === "ACTIVE" && <RevokeInvitationButton id={inv.id} lang={lang} />}
                        <DeletePinButton id={inv.id} lang={lang} used={st === "USED"} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {invitations.length === 0 && (
            <p className="py-6 text-center text-sm text-gray-400"><UserPlus className="mx-auto mb-2" size={24} /> {L("Tiada jemputan.", "No invitations.")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
