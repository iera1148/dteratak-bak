import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { deleteFile } from "@/lib/storage";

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
  if (str("state")) {
    const VALID_STATES = ["Johor","Kedah","Kelantan","Melaka","Negeri Sembilan","Pahang","Perak","Perlis","Pulau Pinang","Sabah","Sarawak","Selangor","Terengganu","W.P. Kuala Lumpur","W.P. Labuan","W.P. Putrajaya"];
    const raw = String(str("state")).trim();
    // accept legacy free-text values (migrated records), normalise common variants
    const match = VALID_STATES.find((v) => v.toLowerCase() === raw.toLowerCase());
    data.state = match || raw;
  }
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

  const existing = await prisma.property.findFirst({
    where: { id: String(body.id), ownerId: user.id },
    include: { bookings: { select: { id: true, bookingStatus: true } }, tenancies: { select: { id: true, status: true } } },
  });
  if (!existing) return jsonError("NOT_FOUND", 404);

  // property type change restricted when dependent records exist
  if (body.propertyType && body.propertyType !== existing.propertyType) {
    const hasActive = existing.bookings.some((b) => ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN"].includes(b.bookingStatus))
      || existing.tenancies.some((t) => ["ACTIVE", "UPCOMING"].includes(t.status));
    if (hasActive) {
      return NextResponse.json(
        { error: "TYPE_CHANGE_BLOCKED", message: "Jenis hartanah tidak boleh diubah kerana masih mempunyai tempahan aktif atau penyewa aktif. / Cannot change property type while active bookings or tenants exist." },
        { status: 409 }
      );
    }
    if ((body.propertyType === "HOMESTAY" && !body.pricePerNight) || (body.propertyType === "RENTAL" && !body.monthlyRent)) {
      return NextResponse.json(
        { error: "TYPE_CHANGE_MISSING_PRICE", message: "Nyatakan harga semalam / sewa bulanan sebelum menukar jenis hartanah. / Provide the nightly price or monthly rent when changing property type." },
        { status: 400 }
      );
    }
  }

  let data;
  try {
    data = parseBody(body);
  } catch {
    return jsonError("INVALID_TYPE");
  }

  const property = await prisma.property.update({ where: { id: existing.id }, data: data as any });
  return NextResponse.json({ ok: true, property });
}

// RESTORE an archived property (stays unpublished until explicitly published)
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.id) return jsonError("MISSING_FIELDS");
  const existing = await prisma.property.findFirst({ where: { id: String(body.id), ownerId: user.id, status: "ARCHIVED" } });
  if (!existing) return jsonError("NOT_FOUND", 404);
  await prisma.property.update({ where: { id: existing.id }, data: { status: "DRAFT" } });
  return NextResponse.json({ ok: true, restored: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("MISSING_FIELDS");

  const existing = await prisma.property.findFirst({
    where: { id, ownerId: user.id },
    include: {
      bookings: { select: { id: true, bookingStatus: true } },
      tenancies: { select: { id: true, status: true } },
      rentalCharges: { select: { id: true, status: true } },
      images: { select: { id: true, storagePath: true } },
      invitations: { where: { usedAt: null, revokedAt: null }, select: { id: true } },
    },
  });
  if (!existing) return jsonError("NOT_FOUND", 404);

  // Homestay restrictions: unresolved booking obligations block deletion
  const activeBookings = existing.bookings.filter((b) =>
    ["PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN"].includes(b.bookingStatus)
  );
  // Rental restrictions: active tenants or unresolved obligations
  const activeTenancies = existing.tenancies.filter((t) => ["ACTIVE", "UPCOMING"].includes(t.status));
  const openCharges = existing.rentalCharges.filter((c) => ["PENDING", "PARTIALLY_PAID", "OVERDUE"].includes(c.status));

  if (activeBookings.length > 0 || activeTenancies.length > 0 || openCharges.length > 0) {
    const reasons: string[] = [];
    if (activeBookings.length > 0) reasons.push(`${activeBookings.length} tempahan aktif / active booking(s)`);
    if (activeTenancies.length > 0) reasons.push(`${activeTenancies.length} penyewa aktif / active tenant(s)`);
    if (openCharges.length > 0) reasons.push(`${openCharges.length} caj belum selesai / outstanding charge(s)`);
    return NextResponse.json(
      { error: "HAS_ACTIVE_OBLIGATIONS", reasons },
      { status: 409 }
    );
  }

  // Safe: historical (completed/ended) records preserved via null-out; delete property + cleanup storage
  const imagePaths = existing.images.map((i) => i.storagePath);

  await prisma.$transaction(async (tx) => {
    // revoke unused invitations so they can't be used against a deleted property
    await tx.tenantInvitation.updateMany({
      where: { propertyId: id, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.property.delete({ where: { id } });
  });

  // storage cleanup AFTER the DB commit succeeded
  for (const p of imagePaths) {
    try { await deleteFile("propertyImages", p); } catch { /* retry-safe */ }
  }

  await prisma.auditLog.create({
    data: { actorId: user.id, actionType: "PROPERTY_DELETED", entityType: "property", entityId: id, metadata: JSON.stringify({ name: existing.propertyName, images: imagePaths.length }) },
  });

  return NextResponse.json({ ok: true, deleted: true, removedImages: imagePaths.length });
}
