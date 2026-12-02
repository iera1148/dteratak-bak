/**
 * Verifies Supabase PostgreSQL + Storage configuration before deployment.
 * Usage: npx tsx scripts/verify-supabase-storage.ts
 * Requires env: DATABASE_URL (PostgreSQL), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";

const BUCKETS = [
  "property-images",
  "homestay-receipts",
  "rental-receipts",
  "tenancy-agreements",
  "maintenance",
  "expenses",
  "duitnow-qr",
];

async function main() {
  console.log("== D'Teratak Bak production configuration check ==\n");

  // Database
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith("file:")) {
    console.log("❌ DATABASE_URL is not set to a PostgreSQL connection string.");
  } else {
    const prisma = new PrismaClient();
    try {
      await prisma.$queryRaw`SELECT 1`;
      console.log("✅ PostgreSQL reachable via DATABASE_URL");
      const profiles = await prisma.profile.count();
      const properties = await prisma.property.count();
      console.log(`   records: profiles=${profiles} properties=${properties}`);
    } catch (e: any) {
      console.log("❌ PostgreSQL connection failed:", e.message);
    } finally {
      await prisma.$disconnect();
    }
  }

  // Storage
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.log("❌ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — storage will fall back to local filesystem (not persistent on Vercel).");
  } else {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await sb.storage.listBuckets();
    if (error) {
      console.log("❌ Supabase Storage access failed:", error.message);
    } else {
      const names = new Set(data.map((b) => b.id));
      for (const b of BUCKETS) {
        if (names.has(b)) {
          const isPublic = data.find((x) => x.id === b)?.public;
          console.log(`✅ bucket "${b}" exists (${isPublic ? "public" : "private"})`);
        } else {
          console.log(`⚠️  bucket "${b}" missing — run npm run verify:supabase-storage after creating it, or create it in the Supabase dashboard.`);
        }
      }
    }
  }

  console.log("\nDone.");
}

main();
