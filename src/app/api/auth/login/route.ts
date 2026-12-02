import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { hashPassword, verifyPassword, isValidEmail, rateLimit } from "@/lib/utils";
import { jsonError } from "@/lib/api";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!await rateLimit(`login:${ip}`, 10, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const body = await req.json().catch(() => null);
  if (!body?.email || !body?.password) return jsonError("MISSING_FIELDS");

  const email = String(body.email).trim().toLowerCase();
  if (!isValidEmail(email)) return jsonError("INVALID_EMAIL");

  const profile = await prisma.profile.findUnique({ where: { email } });
  if (!profile || !verifyPassword(String(body.password), profile.passwordHash)) {
    return jsonError("INVALID_CREDENTIALS", 401);
  }

  await createSession(profile.id);
  return NextResponse.json({ ok: true, role: profile.role });
}
