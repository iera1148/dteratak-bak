import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { addDays } from "@/lib/utils";

// Owner manually blocks/unblocks dates on a property
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.propertyId || !body?.startDate || !body?.endDate) return jsonError("MISSING_FIELDS");

  const property = await prisma.property.findFirst({ where: { id: String(body.propertyId), ownerId: user.id } });
  if (!property) return jsonError("NOT_FOUND", 404);

  const start = new Date(String(body.startDate));
  const end = new Date(String(body.endDate));
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return jsonError("INVALID_DATES");

  if (body.action === "UNBLOCK") {
    // delete blocking records overlapping the range
    await prisma.availability.deleteMany({
      where: { propertyId: property.id, status: "BLOCKED", startDate: { lt: end }, endDate: { gt: start } },
    });
    return NextResponse.json({ ok: true });
  }

  // check overlap with real bookings
  const overlap = await prisma.availability.findFirst({
    where: { propertyId: property.id, status: { in: ["PENDING", "RESERVED", "CONFIRMED"] }, startDate: { lt: end }, endDate: { gt: start } },
  });
  if (overlap) return jsonError("HAS_BOOKINGS", 409);

  const block = await prisma.availability.create({
    data: { propertyId: property.id, startDate: start, endDate: end, status: "BLOCKED" },
  });
  return NextResponse.json({ ok: true, block });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");
  const rec = await prisma.availability.findFirst({ where: { id, property: { ownerId: user.id } } });
  if (!rec) return jsonError("NOT_FOUND", 404);
  await prisma.availability.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
