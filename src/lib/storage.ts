import fs from "fs";
import path from "path";

// Persistent local file storage (equivalent to object storage buckets, organised by category).
const STORAGE_ROOT = path.join(process.cwd(), "storage");

export const BUCKETS = {
  propertyImages: "property-images", // public homestay photos + private rental photos
  homestayReceipts: "homestay-receipts",
  rentalReceipts: "rental-receipts",
  agreements: "tenancy-agreements",
  maintenance: "maintenance",
  expenses: "expenses",
  duitnowQr: "duitnow-qr",
} as const;

export type Bucket = keyof typeof BUCKETS;

function bucketPath(bucket: Bucket, rel: string): string {
  return path.join(STORAGE_ROOT, BUCKETS[bucket], rel);
}

export async function saveFile(bucket: Bucket, filename: string, data: Buffer): Promise<string> {
  // returns storage path relative to storage root: "<bucket>/<rel>"
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const dir = path.join(STORAGE_ROOT, BUCKETS[bucket]);
  fs.mkdirSync(dir, { recursive: true });
  const rel = `${crypto.randomUUID()}-${safe}`;
  fs.writeFileSync(path.join(dir, rel), data);
  return `${BUCKETS[bucket]}/${rel}`;
}

export function readFile(bucket: Bucket, rel: string): Buffer | null {
  const full = bucketPath(bucket, rel);
  // prevent path traversal
  if (!full.startsWith(path.join(STORAGE_ROOT, BUCKETS[bucket]))) return null;
  try {
    return fs.readFileSync(full);
  } catch {
    return null;
  }
}

export function deleteFile(bucket: Bucket, rel: string): void {
  const full = bucketPath(bucket, rel);
  if (!full.startsWith(path.join(STORAGE_ROOT, BUCKETS[bucket]))) return;
  try {
    fs.unlinkSync(full);
  } catch {
    // ignore
  }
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

export function contentTypeFor(pathname: string): string {
  const ext = path.extname(pathname).toLowerCase();
  const map: Record<string, string> = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf",
  };
  return map[ext] || "application/octet-stream";
}
