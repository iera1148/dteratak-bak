import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseBody(body: Record<string, unknown>) {
  const data: Record<string, unknown> = {};
  const str = (k: string) => (body[k] !== undefined && body[k] !== null ? String(body[k]).trim() : undefined);
  const n = (k: string) => (body[k] !== undefined && body[k] !== "" && num(body[k]) !== null ? num(body[k]) : undefined);

  if (str("propertyName")) data.propertyName = str("propertyName");
  if (str("propertyType")) {
    if (!["HOMESTAY", "RENTAL"].includes(String(str("propertyType")))) throw new Error("INVALID_TYPE");
    data.propertyType = str("propertyType");
  }
  if (body.descriptionBm !== undefined) data.descriptionBm = String(body.descriptionBm);
  if (body.descriptionEn !== undefined) data.descriptionEn = String(body.descriptionEn);
  if (str("address")) data.address = str("address");
  if (str("city")) data.city = str("city");
  if (str("state")) data.state = str("state");
  if (str("postcode") !== undefined) data.postcode = str("postcode");
  if (n("latitude") !== undefined) data.latitude = n("latitude");
  if (n("longitude") !== undefined) data.longitude = n("longitude");
  if (n("pricePerNight") !== undefined) data.pricePerNight = n("pricePerNight");
  if (n("monthlyRent") !== undefined) data.monthlyRent = n("monthlyRent");
  if (n("cleaningFee") !== undefined) data.cleaningFee = n("cleaningFee");
  if (n("bedrooms") !== undefined) data.bedrooms = Math.max(0, n("bedrooms")!);
  if (n("bathrooms") !== undefined) data.bathrooms = Math.max(0, n("bathrooms")!);
  if (n("guestCapacity") !== undefined) data.guestCapacity = Math.max(0, n("guestCapacity")!);
  if (n("minStayNights") !== undefined) data.minStayNights = Math.max(1, n("minStayNights")!);
  if (str("checkInTime") !== undefined) data.checkInTime = str("checkInTime");
  if (str("checkOutTime") !== undefined) data.checkOutTime = str("checkOutTime");
  if (body.facilities !== undefined) {
    const arr = Array.isArray(body.facilities) ? body.facilities : String(body.facilities).split(",");
    data.facilities = JSON.stringify(arr.map((f) => String(f).trim()).filter(Boolean));
  }
  if (body.houseRulesBm !== undefined) data.houseRulesBm = String(body.houseRulesBm);
  if (body.houseRulesEn !== undefined) data.houseRulesEn = String(body.houseRulesEn);
  if (str("status") && ["DRAFT", "PUBLISHED", "UNAVAILABLE", "OCCUPIED", "ARCHIVED"].includes(String(str("status")))) {
    data.status = str("status");
  }
  if (str("depositType") && ["NONE", "PERCENT", "FIXED", "FULL"].includes(String(str("depositType")))) data.depositType = str("depositType");
  if (n("depositValue") !== undefined) data.depositValue = n("depositValue");
  if (str("balancePolicy") && ["BEFORE_CHECKIN", "ON_ARRIVAL"].includes(String(str("balancePolicy")))) data.balancePolicy = str("balancePolicy");
  if (body.cashAllowed !== undefined) data.cashAllowed = Boolean(body.cashAllowed);
  return data;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, status: { not: "ARCHIVED" } },
    include: { images: { orderBy: { displayOrder: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ properties });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body) return jsonError("MISSING_FIELDS");

  let data;
  try {
    data = parseBody(body);
  } catch {
    return jsonError("INVALID_TYPE");
  }
  if (!data.propertyName || !data.propertyType || !data.address || !data.city || !data.state) {
    return jsonError("MISSING_FIELDS");
  }

  const property = await prisma.property.create({
    data: { ...(data as any), ownerId: user.id, status: (data.status as string) || "DRAFT" },
  });

  // default contact settings + payment settings shell
  await prisma.propertyContactSetting.create({ data: { ownerId: user.id, propertyId: property.id } });
  await prisma.ownerPaymentSetting.create({
    data: { ownerId: user.id, propertyId: property.id, acceptedPaymentMethods: property.propertyType === "HOMESTAY" ? "DUITNOW,BANK_TRANSFER" : "DUITNOW,BANK_TRANSFER" },
  });

  return NextResponse.json({ ok: true, property });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.id) return jsonError("MISSING_FIELDS");

  const existing = await prisma.property.findFirst({ where: { id: String(body.id), ownerId: user.id } });
  if (!existing) return jsonError("NOT_FOUND", 404);

  let data;
  try {
    data = parseBody(body);
  } catch {
    return jsonError("INVALID_TYPE");
  }

  const property = await prisma.property.update({ where: { id: existing.id }, data: data as any });
  return NextResponse.json({ ok: true, property });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");

  const existing = await prisma.property.findFirst({
    where: { id, ownerId: user.id },
    include: { bookings: true, tenancies: true, rentalCharges: true },
  });
  if (!existing) return jsonError("NOT_FOUND", 404);

  // Archive if it has historical records; hard-delete only empty draft properties.
  if (existing.bookings.length > 0 || existing.tenancies.length > 0 || existing.rentalCharges.length > 0) {
    await prisma.property.update({ where: { id }, data: { status: "ARCHIVED" } });
    return NextResponse.json({ ok: true, archived: true });
  }
  await prisma.property.delete({ where: { id } });
  return NextResponse.json({ ok: true, deleted: true });
}
