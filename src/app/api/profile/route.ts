import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/utils";

// Update own profile (name, phone, language) and password.
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("MISSING_FIELDS");

  const data: Record<string, unknown> = {};
  if (body.fullName) data.fullName = String(body.fullName).trim();
  if (body.phone !== undefined) data.phone = String(body.phone).trim();
  if (body.preferredLanguage) data.preferredLanguage = body.preferredLanguage === "en" ? "en" : "bm";

  if (body.newPassword) {
    const profile = await prisma.profile.findUnique({ where: { id: user.id } });
    if (!profile) return jsonError("UNAUTHORIZED", 401);
    if (!verifyPassword(String(body.currentPassword || ""), profile.passwordHash)) {
      return jsonError("INVALID_CREDENTIALS", 401);
    }
    const pw = String(body.newPassword);
    if (pw.length < 8 || !/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return jsonError("WEAK_PASSWORD");
    data.passwordHash = hashPassword(pw);
  }

  await prisma.profile.update({ where: { id: user.id }, data });
  return NextResponse.json({ ok: true });
}
