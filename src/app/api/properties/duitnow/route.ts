import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, deleteFile } from "@/lib/storage";

// Upload / replace / remove DuitNow QR image for a property's payment settings.
// QR images are stored as-is (no cropping/compression) so codes stay scannable.
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const form = await req.formData();
  const propertyId = String(form.get("propertyId") || "");
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError("NO_FILES");

  const property = await prisma.property.findFirst({
    where: { id: propertyId, ownerId: user.id },
    include: { paymentSetting: true },
  });
  if (!property) return jsonError("NOT_FOUND", 404);

  if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) return jsonError("INVALID_FILE_TYPE");
  if (file.size > 5 * 1024 * 1024) return jsonError("FILE_TOO_LARGE");

  const buf = Buffer.from(await file.arrayBuffer());
  const rel = await saveFile("duitnowQr", file.name, buf);
  const old = property.paymentSetting?.duitnowQrStoragePath;
  await prisma.ownerPaymentSetting.update({
    where: { propertyId },
    data: { duitnowQrStoragePath: rel, qrEnabled: true },
  });
  // only delete the old file AFTER the DB reference has been updated
  if (old && old !== rel) await deleteFile("duitnowQr", old);
  return NextResponse.json({ ok: true, storagePath: rel });
}

// Remove QR image
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const propertyId = searchParams.get("propertyId");
  if (!propertyId) return jsonError("MISSING_FIELDS");
  const property = await prisma.property.findFirst({
    where: { id: propertyId, ownerId: user.id },
    include: { paymentSetting: true },
  });
  if (!property?.paymentSetting?.duitnowQrStoragePath) return jsonError("NOT_FOUND", 404);
  const old = property.paymentSetting.duitnowQrStoragePath;
  await prisma.ownerPaymentSetting.update({ where: { propertyId }, data: { duitnowQrStoragePath: null } });
  await deleteFile("duitnowQr", old);
  return NextResponse.json({ ok: true });
}
