import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { hashPassword, isValidEmail, rateLimit } from "@/lib/utils";
import { jsonError } from "@/lib/api";
import { notify } from "@/lib/notifications";
import { sha256 } from "@/lib/utils";
import bcrypt from "bcryptjs";

// Owner registration: role is assigned server-side, never from client input.
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!await rateLimit(`register:${ip}`, 5, 60_000, prisma)) return jsonError("RATE_LIMITED", 429);

  const body = await req.json().catch(() => null);
  if (!body) return jsonError("MISSING_FIELDS");

  const fullName = String(body.fullName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");
  const businessName = String(body.businessName || "").trim();
  const agreed = Boolean(body.agreeTerms);

  if (!fullName || !email || !password || !phone) return jsonError("MISSING_FIELDS");
  if (!isValidEmail(email)) return jsonError("INVALID_EMAIL");
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) return jsonError("WEAK_PASSWORD");
  if (password !== confirmPassword) return jsonError("PASSWORD_MISMATCH");
  if (!agreed) return jsonError("TERMS_REQUIRED");

  const existing = await prisma.profile.findUnique({ where: { email } });
  if (existing) return jsonError("EMAIL_TAKEN", 409);

  const profile = await prisma.profile.create({
    data: {
      fullName,
      email,
      phone,
      passwordHash: hashPassword(password),
      role: "OWNER",
      preferredLanguage: body.preferredLanguage === "en" ? "en" : "bm",
    },
  });

  if (businessName) {
    await prisma.auditLog.create({
      data: { actorId: profile.id, actionType: "OWNER_REGISTERED", entityType: "profile", entityId: profile.id, metadata: JSON.stringify({ businessName }) },
    });
  }

  await createSession(profile.id);
  return NextResponse.json({ ok: true, role: "OWNER" });
}
