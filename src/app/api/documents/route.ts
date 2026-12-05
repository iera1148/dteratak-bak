import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, deleteFile, MAX_IMAGE_SIZE } from "@/lib/storage";
import { notify } from "@/lib/notifications";

// Maintenance photo upload (tenant)
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "TENANT") return jsonError("UNAUTHORIZED", 401);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return jsonError("NO_FILES");
  if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) return jsonError("INVALID_FILE_TYPE");
  if (file.size > MAX_IMAGE_SIZE) return jsonError("FILE_TOO_LARGE");
  const buf = Buffer.from(await file.arrayBuffer());
  const rel = await saveFile("maintenance", file.name, buf);
  return NextResponse.json({ ok: true, storagePath: rel });
}

// Tenancy agreements: owner upload, replace, archive
export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const form = await req.formData();
  const tenancyId = String(form.get("tenancyId") || "");
  const title = String(form.get("documentTitle") || "");
  const startDate = new Date(String(form.get("startDate") || ""));
  const endDate = form.get("endDate") ? new Date(String(form.get("endDate"))) : null;
  const file = form.get("file");

  const tenancy = await prisma.tenancy.findFirst({ where: { id: tenancyId, ownerId: user.id }, include: { tenant: true, property: true } });
  if (!tenancy) return jsonError("NOT_FOUND", 404);
  if (!title || isNaN(startDate.getTime())) return jsonError("MISSING_FIELDS");
  if (!(file instanceof File) || file.size === 0) return jsonError("NO_FILES");
  if (file.type !== "application/pdf") return jsonError("INVALID_FILE_TYPE");
  if (file.size > 10 * 1024 * 1024) return jsonError("FILE_TOO_LARGE");

  const buf = Buffer.from(await file.arrayBuffer());
  const rel = await saveFile("agreements", file.name, buf);

  // archive previous active agreement
  await prisma.tenancyAgreement.updateMany({
    where: { tenantId: tenancy.id, status: "ACTIVE" },
    data: { status: "ARCHIVED" },
  });

  const year = new Date().getFullYear();
  const refs = await prisma.tenancyAgreement.findMany({ where: { agreementReference: { startsWith: `DTB-AGR-${year}-` } }, select: { agreementReference: true } });
  const maxSeq = refs.reduce((m, r) => Math.max(m, parseInt(r.agreementReference.split("-")[3], 10) || 0), 0);
  const agreement = await prisma.tenancyAgreement.create({
    data: {
      agreementReference: `DTB-AGR-${year}-${String(maxSeq + 1).padStart(4, "0")}`,
      ownerId: user.id,
      tenantId: tenancy.id,
      propertyId: tenancy.propertyId,
      documentTitle: title,
      documentStoragePath: rel,
      agreementStatus: "SIGNED_ACTIVE",
      startDate,
      endDate,
      status: "ACTIVE",
    },
  });

  if (tenancy.profileId) {
    await notify({
      recipientProfileId: tenancy.profileId,
      notificationType: "AGREEMENT_UPLOADED",
      title: "Perjanjian Sewaan / Tenancy Agreement",
      message: title,
    });
  }
  return NextResponse.json({ ok: true, agreementId: agreement.id });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");
  const agreement = await prisma.tenancyAgreement.findFirst({ where: { id, ownerId: user.id } });
  if (!agreement) return jsonError("NOT_FOUND", 404);
  await prisma.tenancyAgreement.update({ where: { id }, data: { status: "ARCHIVED" } });
  return NextResponse.json({ ok: true });
}
