/**
 * Creates the required Supabase Storage buckets (idempotent).
 * Usage: npx tsx --env-file=.env scripts/create-buckets.ts
 */
import { createClient } from "@supabase/supabase-js";

const buckets: Array<[string, boolean]> = [
  ["property-images", true], // public: published homestay photos
  ["homestay-receipts", false],
  ["rental-receipts", false],
  ["tenancy-agreements", false],
  ["maintenance", false],
  ["expenses", false],
  ["duitnow-qr", false],
  ["business-profile", true], // public profile photo for the Contact Us page
];

async function main() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  const sb = createClient(url, key, { auth: { persistSession: false } });

  for (const [name, isPublic] of buckets) {
    const { error } = await sb.storage.createBucket(name, { public: isPublic });
    if (error && !error.message.toLowerCase().includes("already exists")) {
      console.log("⚠️ ", name, error.message);
    }
  }
  const { data, error: listError } = await sb.storage.listBuckets();
  if (listError) throw listError;
  data.forEach((b) => console.log("✅", b.id, b.public ? "(public)" : "(private)"));
}

main();
