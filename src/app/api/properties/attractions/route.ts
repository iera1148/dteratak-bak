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

  const order = await prisma.attraction.count({ where: { propertyId: property.id } });
  const attraction = await prisma.attraction.create({
    data: {
      propertyId: property.id,
      attractionName: String(body.attractionName),
      category: String(body.category),
      address: body.address ? String(body.address) : null,
      description: body.description ? String(body.description) : null,
      latitude: body.latitude !== undefined && body.latitude !== "" ? Number(body.latitude) : null,
      longitude: body.longitude !== undefined && body.longitude !== "" ? Number(body.longitude) : null,
      distanceKm: body.distanceKm !== undefined && body.distanceKm !== "" ? Number(body.distanceKm) : null,
      distanceMethod: body.distanceMethod ? String(body.distanceMethod) : null,
      travelMinutes: body.travelMinutes !== undefined && body.travelMinutes !== "" ? Number(body.travelMinutes) : null,
      travelMode: body.travelMode ? String(body.travelMode) : "DRIVING",
      travelSource: body.travelSource ? String(body.travelSource) : "OWNER",
      travelNotes: body.travelNotes ? String(body.travelNotes) : null,
      calculatedAt: body.distanceMethod === "ROUTE" ? new Date() : null,
      displayOrder: order,
      isPublished: body.isPublished === false ? false : true,
    },
  });
  return NextResponse.json({ ok: true, attraction });
}


// PATCH: update / reorder / publish / feature a nearby place
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.propertyId || !body?.id) return jsonError("MISSING_FIELDS");
  const property = await prisma.property.findFirst({ where: { id: String(body.propertyId), ownerId: user.id } });
  if (!property) return jsonError("NOT_FOUND", 404);
  const attraction = await prisma.attraction.findFirst({ where: { id: String(body.id), propertyId: property.id } });
  if (!attraction) return jsonError("NOT_FOUND", 404);

  if (body.action === "REORDER" && Array.isArray(body.order)) {
    for (let i = 0; i < body.order.length; i++) {
      await prisma.attraction.updateMany({ where: { id: String(body.order[i]), propertyId: property.id }, data: { displayOrder: i } });
    }
    return NextResponse.json({ ok: true });
  }

  const data: Record<string, unknown> = {};
  if (body.attractionName) data.attractionName = String(body.attractionName);
  if (body.category) data.category = String(body.category);
  if (body.description !== undefined) data.description = body.description ? String(body.description) : null;
  if (body.travelMinutes !== undefined) { data.travelMinutes = Number(body.travelMinutes); data.travelSource = "OWNER"; }
  if (body.travelMode) data.travelMode = String(body.travelMode);
  if (body.travelNotes !== undefined) data.travelNotes = body.travelNotes ? String(body.travelNotes) : null;
  if (body.isPublished !== undefined) data.isPublished = Boolean(body.isPublished);
  if (body.featured !== undefined) data.featured = Boolean(body.featured);
  if (body.distanceKm !== undefined) { data.distanceKm = Number(body.distanceKm); data.distanceMethod = "MANUAL"; }
  await prisma.attraction.update({ where: { id: attraction.id }, data });
  return NextResponse.json({ ok: true });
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
