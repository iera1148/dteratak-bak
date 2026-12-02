import crypto from "crypto";

export const SESSION_COOKIE = "dtb_session";
export const BOOKING_COOKIE = "dtb_tracking";
export const LANG_COOKIE = "dtb_lang";

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function generatePin(): string {
  // 6-digit numeric PIN from a cryptographically secure source
  return (crypto.randomInt(0, 1_000_000)).toString().padStart(6, "0");
}

export function generateBookingReference(seq: number): string {
  return `DTB-${new Date().getFullYear()}-${String(seq).padStart(4, "0")}`;
}

// ---------- auth (sync bcryptjs via stdlib crypto would be slower; use bcryptjs) ----------
import bcrypt from "bcryptjs";
export const hashPassword = (pw: string) => bcrypt.hashSync(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compareSync(pw, hash);

// ---------- monetary ----------
export function toCents(v: number): number {
  return Math.round(v * 100);
}
export function fromCents(c: number): number {
  return c / 100;
}
export function addMoney(...vals: number[]): number {
  return fromCents(vals.reduce((s, v) => s + toCents(v || 0), 0));
}

// ---------- dates (Asia/Kuala_Lumpur is UTC+8, no DST; operate on UTC dates but format with offset) ----------
export const KL_TZ = "Asia/Kuala_Lumpur";

export function nightsBetween(checkIn: Date, checkOut: Date): number {
  return Math.max(0, Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000));
}

export function addDays(d: Date, days: number): Date {
  const n = new Date(d);
  n.setUTCDate(n.getUTCDate() + days);
  return n;
}

// Haversine straight-line distance in km
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ---------- rate limiting ----------
// In-memory fast path plus a persistent database window so limits hold across
// serverless instances (production). Falls back to memory-only if the DB write fails.
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function memoryLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = memoryBuckets.get(key);
  if (!b || b.resetAt < now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  db?: { rateLimit: any },
): Promise<boolean> {
  if (!db) return memoryLimit(key, limit, windowMs);
  const now = new Date();
  const windowEnd = new Date(now.getTime() + windowMs);
  try {
    const existing = await db.rateLimit.findFirst({
      where: { key, windowEnd: { gt: now } },
      orderBy: { windowEnd: "desc" },
    });
    if (!existing) {
      await db.rateLimit.create({ data: { key, count: 1, windowEnd } });
      // opportunistic cleanup of expired windows
      db.rateLimit.deleteMany({ where: { windowEnd: { lt: now } } }).catch(() => {});
      return true;
    }
    if (existing.count >= limit) return false;
    await db.rateLimit.update({ where: { id: existing.id }, data: { count: { increment: 1 } } });
    return true;
  } catch {
    return memoryLimit(key, limit, windowMs);
  }
}

// ---------- validation helpers ----------
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidMYSPhone(phone: string): boolean {
  return /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s-]/g, ""));
}

export function waLink(phone: string, message: string): string {
  const cleaned = phone.replace(/[\s-]/g, "").replace(/^\+/, "");
  const intl = cleaned.startsWith("6") && cleaned.length >= 10 ? cleaned : `6${cleaned}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

export function parseFacilities(json: string): string[] {
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

// ---------- production app URL ----------
export function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000"
  );
}

// ---------- production app URL ----------
export function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000"
  );
}
