import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Storage abstraction with two backends, selected by environment:
//  - SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set  -> Supabase Storage (production)
//  - otherwise                                     -> local filesystem (development)
// Storage paths are backend-agnostic: "<bucketDir>/<filename>" e.g. "property-images/uuid-x.jpg".
// For Supabase, bucketDir maps to the Supabase bucket name.

const STORAGE_ROOT = path.join(process.cwd(), "storage");

export const BUCKETS = {
  propertyImages: "property-images", // public homestay photos + private rental photos
  homestayReceipts: "homestay-receipts",
  rentalReceipts: "rental-receipts",
  agreements: "tenancy-agreements",
  maintenance: "maintenance",
  expenses: "expenses",
  duitnowQr: "duitnow-qr",
  businessProfile: "business-profile",
} as const;

export type Bucket = keyof typeof BUCKETS;

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const IS_SUPABASE_STORAGE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);

let supabase: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!supabase) {
    supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return supabase;
}

export async function ensureSupabaseBuckets(): Promise<void> {
  if (!IS_SUPABASE_STORAGE) return;
  for (const bucket of Object.values(BUCKETS)) {
    const isPublic = bucket === BUCKETS.propertyImages; // homestay photos are public; rental photos stay gated by app auth
    const { error } = await sb().storage.createBucket(bucket, { public: isPublic });
    if (error && !String(error.message).includes("already exists")) {
      console.error(`bucket ${bucket}:`, error.message);
    }
  }
}

export async function saveFile(bucket: Bucket, filename: string, data: Buffer): Promise<string> {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const rel = `${crypto.randomUUID()}-${safe}`;
  if (IS_SUPABASE_STORAGE) {
    const { error } = await sb().storage.from(BUCKETS[bucket]).upload(rel, data, {
      contentType: guessContentType(safe),
      upsert: false,
    });
    if (error) throw new Error(`STORAGE_UPLOAD_FAILED: ${error.message}`);
    return `${BUCKETS[bucket]}/${rel}`;
  }
  const dir = path.join(STORAGE_ROOT, BUCKETS[bucket]);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, rel), data);
  return `${BUCKETS[bucket]}/${rel}`;
}

// storagePath in the DB is "<bucketName>/<filename>"; Supabase download() expects the
// path relative to the bucket. Strip the bucket prefix defensively so both the full
// storagePath and the bare filename resolve correctly.
function stripBucketPrefix(bucket: Bucket, rel: string): string {
  const bucketName = BUCKETS[bucket];
  const normalized = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  if (normalized.startsWith(`${bucketName}/`)) {
    return normalized.slice(bucketName.length + 1);
  }
  return normalized;
}

export async function readFile(bucket: Bucket, rel: string): Promise<Buffer | null> {
  if (IS_SUPABASE_STORAGE) {
    const clean = stripBucketPrefix(bucket, rel);
    const { data, error } = await sb().storage.from(BUCKETS[bucket]).download(clean);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  }
  const full = path.join(STORAGE_ROOT, BUCKETS[bucket], rel);
  // prevent path traversal
  if (!full.startsWith(path.join(STORAGE_ROOT, BUCKETS[bucket]))) return null;
  try {
    return fs.readFileSync(full);
  } catch {
    return null;
  }
}

export async function deleteFile(bucket: Bucket, rel: string): Promise<void> {
  if (IS_SUPABASE_STORAGE) {
    await sb().storage.from(BUCKETS[bucket]).remove([stripBucketPrefix(bucket, rel)]);
    return;
  }
  const full = path.join(STORAGE_ROOT, BUCKETS[bucket], rel);
  if (!full.startsWith(path.join(STORAGE_ROOT, BUCKETS[bucket]))) return;
  try {
    fs.unlinkSync(full);
  } catch {
    // ignore
  }
}

// Public URL for published homestay photos (Supabase public bucket). For local dev, falls back to the API route.
export function publicFileUrl(bucket: Bucket, rel: string): string | null {
  if (IS_SUPABASE_STORAGE) {
    return `${SUPABASE_URL}/storage/v1/object/public/${BUCKETS[bucket]}/${stripBucketPrefix(bucket, rel)}`;
  }
  return null;
}

export const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
export const RECEIPT_TYPES = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;

export function validateUpload(file: { size: number; type: string | null }, types: string[], maxSize: number): string | null {
  if (!file.type || !types.includes(file.type)) return "INVALID_FILE_TYPE";
  if (file.size > maxSize) return "FILE_TOO_LARGE";
  return null;
}

function guessContentType(name: string): string {
  const ext = path.extname(name).toLowerCase();
  const map: Record<string, string> = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf",
  };
  return map[ext] || "application/octet-stream";
}

export function contentTypeFor(pathname: string): string {
  return guessContentType(pathname);
}
