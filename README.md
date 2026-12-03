# D'Teratak Bak

**Tempat Selesa, Urusan Lebih Mudah.**

A Malaysian accommodation platform combining **short-term homestay reservations** and **long-term residential rental management** into one application  built for the ILMUCODE University Hackathon.

![Logo](public/logo-horizontal.png)

---

## Features


### Public website (no account required)
- Homepage with hero, search, featured homestays, Why Choose Us, Services, About/Vision/Mission
- Homestay discovery with search, filters (location, guests, price range) and sorting
- Homestay detail page: photo gallery, facilities, house rules, nearby attractions with straight-line (haversine) distances
- **Guest booking without an account** with server-side price calculation and price snapshots
- **Secure booking tracking** — unguessable access tokens (hashed at rest), status timeline, payment instructions, receipt upload, cancellation requests, and a **booking confirmation PDF** once confirmed
- Full **BM | EN bilingual support** (default Bahasa Melayu), persisted across pages and refreshes

### Owner dashboard
- Overview with live statistics and charts (income vs expenses, monthly income, income distribution)
- Multi-property management (Homestay / Residential Rental) with statuses: Draft, Published, Unavailable, Occupied, Archived (auto-archive instead of delete when historical records exist)
- **Editable property photographs** — up to 10 images per property, cover selection, deletion, persistent storage, 5MB/type validation on client and server
- Nearby attractions manager with coordinates
- Booking management: approve / reject with reason, approve reserves dates with a configurable payment deadline (default 24h), payment receipt verification, check-in/out, completion, cancellation with refund recording
- **Availability calendar** (60-day grid) with manual date blocking; check-out day does not block same-day check-in
- **Tenant invitation PIN system**: secure 6-digit PINs (bcrypt-hashed, shown once, copy & WhatsApp share), configurable validity, history, revoke
- Tenants management with tenancy updates, end-tenancy, idempotent monthly rent charge generation, additional charges (utilities, deposit, etc.)
- Rental receipt verification with cash recording, duplicate-verification prevention
- Homestay payment verification with receipt previews
- Tenancy agreement PDF upload/replace/archive (private, authorised access only)
- Maintenance report workflow with status history
- Expense manager with receipt attachments
- Financial reports with period/property filters, **Excel (.xlsx) and PDF export** whose totals match the dashboard
- WhatsApp Click-to-Chat message templates (approval, confirmation, reminders, rejection — BM/EN), never auto-sent
- Database-backed notifications with unread badges and mark-as-read
- Profile settings incl. secure password change

### Tenant dashboard
- Overview: property card, rent, next due date, outstanding balance, latest payment status
- My Rental Property (read-only), facilities, house rules
- Make Payment against open charges with payment instructions (DuitNow QR / bank details) and receipt upload; **replace rejected receipts** via controlled resubmission
- Payment history with filters and receipt access
- Tenancy agreement viewing/download
- Maintenance report submission with photos and status tracking
- Contact owner (WhatsApp / call / email) with pre-filled messages
- Notifications and profile settings

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide icons |
| Backend | Next.js API routes (server-side authorisation on every endpoint) |
| Database | **Prisma ORM** — SQLite for local dev, **Supabase PostgreSQL** for production (switch via `npm run provider:pg` + migrations) |
| Storage | **Supabase Storage** in production (env-driven adapter; local filesystem in dev) — private files gated by per-request authorisation |
| Auth | Session-cookie authentication with `sha256`-hashed session tokens, bcrypt password hashing, server-assigned roles |
| Storage | Persistent local file storage organised by bucket (equivalent of object storage), served through an authorisation-checked `/api/files/[bucket]` route with path-traversal protection |
| Charts | Recharts |
| Exports | ExcelJS (.xlsx), PDFKit (.pdf) |

All services are **free and self-contained** — no paid dependencies, no external API keys required.

---

## Getting started

```bash
npm install
npx prisma db push     # create SQLite database (prisma/dev.db)
npx tsx prisma/seed.ts # optional demo data
npm run dev            # http://localhost:3000
```

Production:

```bash
npm run build
npm start
```

### Demo accounts (after seeding)

| Role | Email | Password |
|---|---|---|
| Owner | `owner@dteratak.test` | `Password123` |
| Tenant | `tenant@dteratak.test` | `Password123` |

A demo booking `DTB-2026-0001` exists; its tracking link can be recovered via **Semak Tempahan / Track Booking** using the booking reference.

---

## Security

- Server-side authorisation on every API route and file access; clients can never read other owners'/tenants'/guests' records
- Roles assigned only through trusted server-side logic — never from editable frontend fields
- Booking prices, deposits and totals calculated **server-side** and snapshotted; future price changes don't alter agreed bookings
- Double-booking prevention: overlap checks at booking submission **and** approval, backed by availability records; RESERVED dates expire with the payment deadline
- Invitation PINs: cryptographically generated, bcrypt-hashed at rest, single-use, expiry, revocation, strict rate limiting against guessing
- Booking tracking tokens stored as hashes, revocable, with owner re-issue
- File uploads validated (type + size) on both client and server; private files (receipts, agreements, rental photos) require authorisation per request
- Rate limiting on login, registration, PIN validation, booking submission and tracking lookup
- Financial integrity: verified payments only count as income; duplicate verification blocked; refunds tracked separately from income; refundable deposits kept out of earned revenue
- Audit logs for sensitive actions

---

## Deployment to Vercel + Supabase (production)

### 1. Supabase setup

1. Create a free project at [supabase.com](https://supabase.com) (region closest to Malaysia: Singapore).
2. **Database** — under *Project Settings → Database → Connection string*, copy:
   - the **pooled** connection string (port `6543`, Transaction pooler) → `DATABASE_URL` (used by the app at runtime)
   - the **direct** connection string (port `5432`) → `DIRECT_URL` (used for migrations)
3. **Storage** — buckets are created automatically by the app on first upload (`ensureSupabaseBuckets`), or run `npx tsx scripts/verify-supabase-storage.ts` to check/create them:
   - `property-images` (public — only published-homestay access is served through the app's authorised file route)
   - `homestay-receipts`, `rental-receipts`, `tenancy-agreements`, `maintenance`, `expenses`, `duitnow-qr` (private)
   All private files are streamed through `/api/files/[bucket]` with per-request ownership checks — never via direct public URLs.
4. Copy `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and **`SUPABASE_SERVICE_ROLE_KEY`** (server-only) from *Settings → API*.

### 2. Migrate the database (PostgreSQL)

```bash
# point .env at Supabase first (see .env.example)
npm run provider:pg            # switch prisma/schema.prisma provider to postgresql
npx prisma migrate deploy      # or: npx prisma db push  (creates full schema)
npx tsx scripts/verify-supabase-storage.ts   # verifies DB + all buckets
```

To transfer existing local demo data (optional — skip for a fresh production start):

```bash
npm run provider:sqlite && npx tsx prisma/seed.ts   # nothing to do — dev data stays in SQLite
# For a data copy, use a small script with prisma.$transaction inserts; identifiers and
# password hashes are preserved verbatim since the schema is identical.
```

Then build for production:

```bash
npm run provider:pg && npm run build   # schema must be postgresql for the production image
```

> Remember: before switching back to local development, run `npm run provider:sqlite`.

### 3. GitHub repository

```bash
git remote add origin git@github.com:<your-username>/dteratak-bak.git   # private repo recommended
git push -u origin main
```

`.gitignore` already excludes `.env`, `*.db`, `storage/`, `.next` and `node_modules` — verify with `git status` that no secrets or database files are staged before pushing.

### 4. Vercel

1. Import the `dteratak-bak` repository at [vercel.com/new](https://vercel.com/new) (Next.js is auto-detected).
2. Set **Environment Variables** (Production + Preview):
   `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL=https://<your-project>.vercel.app`
3. Deploy. `postinstall` runs `prisma generate`; the build uses the Node.js runtime (no Edge).
4. Run migrations once against production: `DATABASE_URL=<direct-url> npx prisma migrate deploy` from your machine, or `npx prisma db push` with `DATABASE_URL` pointed at the direct connection.

Notes:
- Tracking links and WhatsApp templates use `NEXT_PUBLIC_APP_URL` (falling back to Vercel's automatic `VERCEL_URL`), never hardcoded localhost.
- Uploads go through server routes to Supabase Storage; with files ≤5MB this fits Vercel's request limits. For larger files later, switch to signed direct-to-storage uploads.
- Demo credentials from development are **not** auto-seeded to production. Create dedicated demo accounts through the normal owner registration flow on the deployed site.

### 5. Backup & recovery

- **Database**: Supabase → *Database → Backups* (daily on free tier); for manual export use `pg_dump "$DATABASE_URL" > backup.sql` and restore with `psql`.
- **Storage**: Supabase does not auto-backup buckets; export critical documents periodically via the dashboard or `supabase storage` CLI.
- **Code**: Git is the source of truth; redeploy from any commit via Vercel.

---

## Known limitations (documented by design)

- Rate limiting is in-memory (per process); use a shared store (e.g. Redis) for multi-instance deployments
- Refunds for manual DuitNow/bank payments are processed externally and recorded by the owner — the app never claims to transfer money
- WhatsApp messages are pre-filled Click-to-Chat links; the sender presses Send. The app remains the source of truth for booking/payment status
- Scheduled background jobs (deadline expiry sweeps) are not included; expired reservations are handled via on-demand status checks (`expiresAt` is stored and enforced on availability checks)
- The hero image is a temporary placeholder — owners upload real property photographs through the dashboard

## Switching to PostgreSQL / Supabase

1. In `prisma/schema.prisma`, change `provider = "sqlite"` to `"postgresql"` and set the `DATABASE_URL` environment variable.
2. Run `npx prisma db push`.
3. (Optional, with Supabase) replace `src/lib/storage.ts` internals with Supabase Storage — the bucket API surface is designed to map 1:1.

## Privacy

The application collects only information necessary for bookings and tenancies, keeps guest/tenant contact data visible only to the relevant owner, stores receipts and agreements privately, and documents its practices on the public Privacy Policy page.
