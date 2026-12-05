import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { generatePin } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { addDays } from "@/lib/utils";

// POST { action: "REGENERATE"|"EXTEND", invitationId, expiryDays? }
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.invitationId || !body?.action) return jsonError("MISSING_FIELDS");
  const inv = await prisma.tenantInvitation.findFirst({ where: { id: String(body.invitationId), ownerId: user.id } });
  if (!inv) return jsonError("NOT_FOUND", 404);
  if (inv.usedAt) return jsonError("ALREADY_USED", 409);

  if (body.action === "REGENERATE") {
    if (inv.usedAt) return jsonError("ALREADY_USED", 409);
    const pin = generatePin();
    const expiryDays = Math.min(90, Math.max(1, parseInt(body.expiryDays) || 7));
    await prisma.$transaction(async (tx) => {
      // invalidate previous PIN (hash replaced) + refresh expiry
      await tx.tenantInvitation.update({
        where: { id: inv.id },
        data: { pinHash: bcrypt.hashSync(pin, 10), pinExpiresAt: addDays(new Date(), expiryDays), revokedAt: null },
      });
      await tx.invitationCommunication.create({
        data: { invitationId: inv.id, ownerId: user.id, activity: "PIN_REGENERATED", channel: "SYSTEM" },
      });
    });
    return NextResponse.json({ ok: true, pin, expiresAt: addDays(new Date(), expiryDays).toISOString(), warning: "PIN lama tidak lagi berfungsi. / The previous PIN no longer works." });
  }

  if (body.action === "EXTEND") {
    const days = Math.min(90, Math.max(1, parseInt(body.expiryDays) || 7));
    const newExpiry = addDays(new Date(), days);
    await prisma.tenantInvitation.update({ where: { id: inv.id }, data: { pinExpiresAt: newExpiry, revokedAt: null } });
    await prisma.invitationCommunication.create({
      data: { invitationId: inv.id, ownerId: user.id, activity: "EXTENDED", channel: "SYSTEM" },
    });
    return NextResponse.json({ ok: true, expiresAt: newExpiry.toISOString() });
  }

  return jsonError("INVALID_ACTION");
}
