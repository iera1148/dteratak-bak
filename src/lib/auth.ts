import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "./db";
import { sha256, randomToken, SESSION_COOKIE } from "./utils";

export type SessionUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "OWNER" | "TENANT";
  isAdmin: boolean;
  isActive: boolean;
  mustChangePassword: boolean;
  preferredLanguage: string;
};

const SESSION_DAYS = 30;

export async function createSession(profileId: string): Promise<void> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await prisma.session.create({ data: { tokenHash: sha256(token), profileId, expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }
  jar.delete(SESSION_COOKIE);
}

// React cache() deduplicates the session lookup for the lifetime of a single
// request/render pass — layout + page + API handlers share one DB round-trip.
export const getSessionUser = cache(async function _getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { profile: true },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  const p = session.profile;
  return {
    id: p.id,
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    role: p.role as "OWNER" | "TENANT",
    isAdmin: p.isAdmin,
    isActive: p.isActive,
    mustChangePassword: p.mustChangePassword,
    preferredLanguage: p.preferredLanguage,
  };
});

export async function requireRole(role: "OWNER" | "TENANT"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.role !== role) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
