import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, deleteFile, IMAGE_TYPES, MAX_IMAGE_SIZE } from "@/lib/storage";
import { notify } from "@/lib/notifications";

// Maintenance reports: tenant creates, owner updates status
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body) return jsonError("MISSING_FIELDS");

  if (user.role === "TENANT") {
    const tenancy = await prisma.tenancy.findFirst({
      where: { profileId: user.id, status: { in: ["ACTIVE", "UPCOMING"] } },
      include: { property: true },
    });
    if (!tenancy) return jsonError("NOT_FOUND", 404);

    const { title, description, category, imageStoragePath } = body;
    if (!title || !description || !category) return jsonError("MISSING_FIELDS");
    const validCategories = ["PLUMBING", "ELECTRICAL", "FURNITURE", "APPLIANCES", "STRUCTURAL", "INTERNET", "GENERAL", "OTHER"];
    if (!validCategories.includes(String(category))) return jsonError("INVALID_CATEGORY");

    const report = await prisma.maintenanceReport.create({
      data: {
        ownerId: tenancy.ownerId,
        tenantId: tenancy.id,
        propertyId: tenancy.propertyId,
        title: String(title).trim(),
        description: String(description),
        category: String(category),
        imageStoragePath: imageStoragePath || null,
        status: "SUBMITTED",
      },
    });
    await notify({
      recipientProfileId: tenancy.ownerId,
      notificationType: "MAINTENANCE_REPORT",
      title: "Laporan Penyelenggaraan / Maintenance Report",
      message: `${tenancy.property.propertyName}: ${title}`,
    });
    return NextResponse.json({ ok: true, reportId: report.id });
  }

  return jsonError("UNAUTHORIZED", 401);
}

// Owner updates report status
export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.reportId || !body?.status) return jsonError("MISSING_FIELDS");

  const report = await prisma.maintenanceReport.findFirst({
    where: { id: String(body.reportId), ownerId: user.id },
    include: { tenancy: true, property: true },
  });
  if (!report) return jsonError("NOT_FOUND", 404);

  const status = String(body.status);
  if (!["SUBMITTED", "IN_PROGRESS", "RESOLVED", "REJECTED"].includes(status)) return jsonError("INVALID_STATUS");

  await prisma.maintenanceReport.update({ where: { id: report.id }, data: { status, ownerRemarks: body.remarks || report.ownerRemarks } });
  await prisma.maintenanceReportUpdate.create({
    data: { reportId: report.id, updatedBy: user.id, status, remarks: body.remarks || null },
  });
  if (report.tenancy.profileId) {
    await notify({
      recipientProfileId: report.tenancy.profileId,
      notificationType: "MAINTENANCE_UPDATE",
      title: "Kemas Kini Laporan / Report Update",
      message: `${report.title}: ${status}`,
    });
  }
  return NextResponse.json({ ok: true });
}
