import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

// Record invitation communication activity (no raw PINs or full secret messages stored)
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.invitationId || !body?.activity) return jsonError("MISSING_FIELDS");
  const inv = await prisma.tenantInvitation.findFirst({ where: { id: String(body.invitationId), ownerId: user.id } });
  if (!inv) return jsonError("NOT_FOUND", 404);
  const valid = ["WHATSAPP_OPENED", "EMAIL_DRAFT_OPENED", "COPIED", "PDF_GENERATED", "REGISTRATION_LINK_COPIED", "SHARED"];
  if (!valid.includes(String(body.activity))) return jsonError("INVALID_ACTIVITY");
  await prisma.invitationCommunication.create({
    data: { invitationId: inv.id, ownerId: user.id, activity: String(body.activity), channel: String(body.channel || "—") },
  });
  return NextResponse.json({ ok: true });
}
