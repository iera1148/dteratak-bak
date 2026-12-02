import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

// Nearby attractions CRUD for a property
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.propertyId || !body?.attractionName || !body?.category) return jsonError("MISSING_FIELDS");

  const property = await prisma.property.findFirst({ where: { id: String(body.propertyId), ownerId: user.id } });
  if (!property) return jsonError("NOT_FOUND", 404);

  const attraction = await prisma.attraction.create({
    data: {
      propertyId: property.id,
      attractionName: String(body.attractionName),
      category: String(body.category),
      address: body.address ? String(body.address) : null,
      description: body.description ? String(body.description) : null,
      latitude: body.latitude !== undefined && body.latitude !== "" ? Number(body.latitude) : null,
      longitude: body.longitude !== undefined && body.longitude !== "" ? Number(body.longitude) : null,
    },
  });
  return NextResponse.json({ ok: true, attraction });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");
  const attraction = await prisma.attraction.findFirst({ where: { id, property: { ownerId: user.id } } });
  if (!attraction) return jsonError("NOT_FOUND", 404);
  await prisma.attraction.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
