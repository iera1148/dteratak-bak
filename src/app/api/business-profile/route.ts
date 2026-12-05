import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, deleteFile } from "@/lib/storage";

const FIELDS = [
  "displayName", "businessName", "phone", "whatsapp", "email", "businessAddress",
  "mapsUrl", "operatingHours", "facebookUrl", "instagramUrl", "tiktokUrl", "shortDescription",
] as const;
const FLAGS = ["showPhone", "showWhatsapp", "showEmail", "showAddress", "showMaps", "showHours", "showSocial"] as const;

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const profile = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });
  return NextResponse.json({ profile });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body) return jsonError("MISSING_FIELDS");

  const data: Record<string, unknown> = {};
  for (const f of FIELDS) if (body[f] !== undefined) data[f] = String(body[f]);
  for (const f of FLAGS) if (body[f] !== undefined) data[f] = Boolean(body[f]);

  const existing = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });
  if (existing) {
    await prisma.businessProfile.update({ where: { ownerId: user.id }, data });
  } else {
    // first profile becomes the designated platform contact automatically
    const anyProfile = await prisma.businessProfile.findFirst();
    await prisma.businessProfile.create({ data: { ownerId: user.id, isPlatformContact: !anyProfile, ...data } });
  }
  // owner may claim/release the public platform contact designation
  if (body.isPlatformContact === true) {
    await prisma.businessProfile.updateMany({ where: { isPlatformContact: true }, data: { isPlatformContact: false } });
    await prisma.businessProfile.update({ where: { ownerId: user.id }, data: { isPlatformContact: true } });
  }
  const saved = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });
  return NextResponse.json({ ok: true, profile: saved });
}

// Profile photo upload
export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return jsonError("NO_FILES");
  if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) return jsonError("INVALID_FILE_TYPE");
  if (file.size > 5 * 1024 * 1024) return jsonError("FILE_TOO_LARGE");

  const buf = Buffer.from(await file.arrayBuffer());
  const rel = await saveFile("businessProfile", file.name, buf);
  const existing = await prisma.businessProfile.findUnique({ where: { ownerId: user.id } });
  if (existing?.profilePhotoPath) await deleteFile("businessProfile", existing.profilePhotoPath);
  if (existing) {
    await prisma.businessProfile.update({ where: { ownerId: user.id }, data: { profilePhotoPath: rel } });
  } else {
    await prisma.businessProfile.create({ data: { ownerId: user.id, profilePhotoPath: rel } });
  }
  return NextResponse.json({ ok: true, path: rel });
}
