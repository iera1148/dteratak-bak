import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, deleteFile, validateUpload, IMAGE_TYPES, MAX_IMAGE_SIZE } from "@/lib/storage";

const MAX_IMAGES = 30;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);

  const form = await req.formData();
  const propertyId = String(form.get("propertyId") || "");
  const property = await prisma.property.findFirst({ where: { id: propertyId, ownerId: user.id }, include: { images: true } });
  if (!property) return jsonError("NOT_FOUND", 404);

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return jsonError("NO_FILES");
  if (property.images.length + files.length > MAX_IMAGES) return jsonError("MAX_IMAGES", 400);

  const created = [];
  for (const file of files) {
    const err = validateUpload({ size: file.size, type: file.type }, IMAGE_TYPES, MAX_IMAGE_SIZE);
    if (err) return jsonError(err, 400);
    const buf = Buffer.from(await file.arrayBuffer());
    const rel = await saveFile("propertyImages", file.name, buf);
    created.push(rel);
  }

  await prisma.property.update({ where: { id: propertyId }, data: { updatedAt: new Date() } });

  const existingCount = property.images.length;
  const existingHasCover = property.images.some((i) => i.isCover);
  let order = existingCount;
  for (let i = 0; i < created.length; i++) {
    const isCover = !existingHasCover && i === 0;
    await prisma.propertyImage.create({
      data: { propertyId, storagePath: created[i], displayOrder: order++, isCover },
    });
  }

  return NextResponse.json({ ok: true, count: existingCount + created.length });
}

// Delete an image or set cover
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.propertyId || !body?.imageId) return jsonError("MISSING_FIELDS");

  const property = await prisma.property.findFirst({ where: { id: String(body.propertyId), ownerId: user.id } });
  if (!property) return jsonError("NOT_FOUND", 404);

  const image = await prisma.propertyImage.findFirst({ where: { id: String(body.imageId), propertyId: property.id } });
  if (!image) return jsonError("NOT_FOUND", 404);

  if (body.action === "SET_COVER") {
    await prisma.propertyImage.updateMany({ where: { propertyId: property.id }, data: { isCover: false } });
    await prisma.propertyImage.update({ where: { id: image.id }, data: { isCover: true } });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "DELETE") {
    await prisma.propertyImage.delete({ where: { id: image.id } });
    await deleteFile("propertyImages", image.storagePath);
    // if it was cover, promote first remaining
    const remaining = await prisma.propertyImage.findFirst({ where: { propertyId: property.id }, orderBy: { displayOrder: "asc" } });
    if (remaining) await prisma.propertyImage.update({ where: { id: remaining.id }, data: { isCover: true } });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "REORDER" && Array.isArray(body.order)) {
    for (let i = 0; i < body.order.length; i++) {
      await prisma.propertyImage.updateMany({
        where: { id: String(body.order[i]), propertyId: property.id },
        data: { displayOrder: i },
      });
    }
    return NextResponse.json({ ok: true });
  }
  return jsonError("INVALID_ACTION");
}
