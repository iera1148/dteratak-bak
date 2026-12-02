// Shared helper: get the current tenant's active tenancy or null
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function getTenantContext() {
  const user = await getSessionUser();
  if (!user || user.role !== "TENANT") return null;
  const tenancy = await prisma.tenancy.findFirst({
    where: { profileId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
    include: {
      property: { include: { images: { orderBy: { displayOrder: "asc" } }, contact: true, owner: { select: { fullName: true, phone: true, email: true } } } },
      rentalCharges: { orderBy: { dueDate: "desc" } },
      rentalPayments: { orderBy: { createdAt: "desc" }, include: { rentalCharge: true } },
      agreements: { where: { status: "ACTIVE" }, orderBy: { createdAt: "desc" } },
      maintenanceReports: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!tenancy) return { user, tenancy: null };
  return { user, tenancy };
}
