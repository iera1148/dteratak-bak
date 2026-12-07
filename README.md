# D'Teratak Bak

**Tempat Selesa, Urusan Lebih Mudah.**

A Malaysian accommodation platform combining **short-term homestay reservations** and **long-term residential rental management** into one application — built for the ILMUCODE University Hackathon.

![Logo](public/logo-horizontal.png)

**Live:** https://dteratak-bak.vercel.app

---

## Features

### Public website (no account required)
- Homepage with hero, search, featured homestays, Why Choose Us, Services, About/Vision/Mission
- Homestay discovery with search, filters (location, guests, price range) and sorting
- Homestay detail page: photo gallery, facilities, house rules, **Nearby Places** with calculated road distances (OSRM) and estimated travel times
- **Guest booking without an account** with server-side price calculation and price snapshots, plus a dedicated **confirmation page** with reference, tracking link and Track Booking button
- **Secure booking tracking** — unguessable access tokens (hashed at rest), status timeline, payment instructions (DuitNow QR with download, bank transfer with copy buttons), receipt upload, cancellation requests, and a **booking confirmation PDF** once confirmed
- Full **BM | EN bilingual support** (default Bahasa Melayu), persisted across pages and refreshes

### Owner dashboard
- Overview with live statistics and charts (income vs expenses, monthly income, income distribution) — DB-level aggregation, lazy-loaded charts
- Multi-property management (Homestay / Residential Rental) with statuses: Draft, Published, Unpublished, Occupied, Archived; **archive / restore / permanent delete** with obligation checks, storage cleanup and audit logging; status and type filter bar
- **Property photo manager** — up to 30 images per property, cover selection, deletion, persistent Supabase Storage, 5MB/type validation on client and server, cache-busted URLs so replacements appear immediately
- **Smart location system** — Malaysian state dropdown (13 states + 3 federal territories), per-state city suggestions with free-text fallback for rural areas, interactive Leaflet map with draggable marker and address search (Nominatim), no manual coordinate entry
- **Nearby Places** — auto-discovery from OpenStreetMap (Overpass), one-click save, manual entry without coordinates (works even when map services are down), road-distance calculation (OSRM), estimated travel time dropdowns (auto or owner estimate), feature / publish / reorder / delete
- Booking management: approve / reject with reason, approval reserves dates with a configurable payment deadline, receipt verification with previews, check-in/out, completion, cancellation with refund recording
- **Communication Centre** per booking — auto-generated bilingual WhatsApp / Email messages (approval, payment reminder, confirmation, rejection and more) with editable preview, production-domain tracking links, and communication history
- **Availability calendar** (60-day grid) with manual date blocking; check-out day does not block same-day check-in
- **Tenant invitation system**: secure 6-digit PINs (bcrypt-hashed, single-use), validity dropdown (24h–30 days), **invitation success card** with Send via WhatsApp (normalised MY numbers), Send via Email draft, Copy Message/PIN/Registration Link, native Share, **downloadable invitation PDF with QR code** to the registration page, editable message with BM/EN toggle, PIN regeneration with old-PIN invalidation, validity extension, communication history, dashboard summary
- **Tenant billing & charges** — add charges across 11 categories (rent, electricity, water, internet, deposits, maintenance, repair, cleaning, other) with descriptions, billing months, notes; monthly rent generation (idempotent); edit/cancel/delete eligible charges with verified-payment protection; new-bill tenant notifications
- Rental receipt verification with cash recording and **multi-bill payment allocation**; duplicate-verification prevention
- Homestay payment verification with receipt previews
- **Tenancy agreement generator** — 3-step wizard (select tenancy → auto-populated landlord/tenant/property data → editable rental terms and clauses), preview, **formal multi-page A4 PDF** with schedules, numbered clauses, page numbers and signature blocks, publish to tenant, signed-copy upload, version history, renewal
- Maintenance report workflow with status history
- Expense manager with receipt attachments
- Financial reports with period/property filters, **Excel (.xlsx) and PDF export** whose totals match the dashboard
- WhatsApp Click-to-Chat message templates (approval, confirmation, reminders, rejection — BM/EN), never auto-sent
- Database-backed notifications with unread badges and mark-as-read
- Profile settings, business profile & public contact management, secure password change, and a **Danger Zone** for password-verified account deletion (with obligation checks and data anonymisation)

### Tenant dashboard
- Overview: property card, rent, next due date, outstanding balance, latest payment status
- My Rental Property (read-only), facilities, house rules
- **Make Payment** with grouped Payment Type dropdown (rental, utilities, deposits, maintenance, other), multi-bill selection with combined totals, amounts defaulted to the outstanding balance, payment instructions (DuitNow QR / bank details) and receipt upload; **replace rejected receipts** via controlled resubmission; Other-Payment submissions route to owner review
- Payment history with filters and receipt access
- Tenancy agreement viewing/download and receipt acknowledgement
- Maintenance report submission with photos and status tracking
- Contact owner (WhatsApp / call / email) with pre-filled messages
- Notifications and profile settings

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide icons |
| Backend | Next.js API routes (server-side authorisation on every endpoint) |
| Database | **Prisma ORM** — SQLite for local dev, **Supabase PostgreSQL** for production |
| Storage | **Supabase Storage** in production (env-driven adapter; local filesystem in dev) — private files gated by per-request authorisation |
| Auth | Session-cookie authentication with `sha256`-hashed session tokens, bcrypt password hashing, server-assigned roles |
| Maps & geo | Leaflet + OpenStreetMap tiles, Nominatim (geocoding), OSRM (road routing), Overpass (POI discovery) — all free, proxied server-side with timeouts |
| Charts | Recharts (lazy-loaded) |
| Exports | ExcelJS (.xlsx), PDFKit (.pdf), qrcode |
| Rate limiting | DB-backed persistent windows — survive serverless instance recycling |

All services are **free and self-contained** — no paid dependencies, no external API keys required.

---

## Getting started (local development)

```bash
npm install
npx prisma generate
# ensure .env: DATABASE_PROVIDER="sqlite", DATABASE_URL="file:./dev.db"
npm run provider:sqlite     # sets the Prisma provider to sqlite
npx prisma db push          # create SQLite database (prisma/dev.db)
npx tsx prisma/seed.ts      # optional demo data
npm run dev                 # http://localhost:3000
```

Production build locally:

```bash
npm run build && npm start
```

> Prisma requires the datasource `provider` to match the target database. Switch it with `npm run provider:sqlite` / `npm run provider:pg` before `prisma db push`, `generate` or `build`.

### Demo accounts (after seeding)

| Role | Email | Password | Track Booking |
|---|---|---|---|
| Owner | `owner@dteratak.test` | `Password123` |
| Tenant 1 | `tenant@dteratak.test` | `Password123` |
| Tenant 2 | `prodtenant@test.com` | `Password123` |
| Homestay 1 | `homestay@dteratak.test` | `-` | `DTB-2026-0012` |
| Homestay 2 | `guest@test.com` | `-` | `DTB-2026-0012` |

Demo bookings (`DTB-2026-…`) can be tracked via **Semak Tempahan / Track Booking** using the booking reference.

---

## Security

- Server-side authorisation on every API route and file access; clients can never read other owners'/tenants'/guests' records
- Roles assigned only through trusted server-side logic — never from editable frontend fields
- Booking prices, deposits and totals calculated **server-side** and snapshotted; future price changes don't alter agreed bookings; **booking and agreement references are collision-proof** (max-sequence generation with race retry) so history deletion cannot break creation
- Double-booking prevention: overlap checks at booking submission **and** approval, backed by availability records; RESERVED dates expire with the payment deadline
- Invitation PINs: cryptographically generated, bcrypt-hashed at rest, single-use, expiry, revocation, **database-backed rate limiting** against guessing; raw PINs are shown once in-session only and never stored in logs or URLs
- Booking tracking tokens stored as hashes, revocable on booking deletion, with owner re-issue
- File uploads validated (type + size) on both client and server; private files (receipts, agreements, rental photos) require authorisation per request; public images served with immutable cache, private files with `no-store`
- DB-backed rate limiting on login, registration, PIN validation, booking submission, tracking lookup and payment submission
- Financial integrity: verified payments only count as income; duplicate verification blocked; multi-bill allocations applied transactionally; refunds tracked separately from income; refundable deposits kept out of earned revenue
- Destructive actions (property delete, account delete, booking history delete, tenancy termination) perform obligation checks, preserve historical financial records, clean up storage only after DB commits, and write audit logs
- Account deletion requires password reauthentication + typed confirmation, anonymises the account, revokes all sessions, and retains required transactional records

---

## Deployment to Vercel + Supabase (production)

> The production deployment for this project is already configured. The steps below document the full setup for reference.

### 1. Supabase setup

1. Create a free project at [supabase.com](https://supabase.com) (region closest to Malaysia: **Singapore**).
2. **Database** — under *Project Settings → Database → Connection string*, copy:
   - the **transaction pooler** string (**port `6543`**, `?pgbouncer=true`) → `DATABASE_URL` (runtime). **Do not use port 5432 for runtime** — session-mode pooling has a 15-client cap that causes intermittent `EMAXCONNSESSION` failures under serverless load.
   - a **direct** connection string → `DIRECT_URL` (migrations)
   - Recommended params on the runtime URL: `?pgbouncer=true&connection_limit=5&pool_timeout=30`
3. **Storage** — buckets are created automatically on first upload, or run `npx tsx --env-file=.env scripts/create-buckets.ts`:
   - `property-images` (public), `business-profile` (public), and private: `homestay-receipts`, `rental-receipts`, `tenancy-agreements`, `maintenance`, `expenses`, `duitnow-qr`
   - All private files are streamed through `/api/files/[bucket]` with per-request ownership checks — never via direct public URLs.
4. Copy `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and **`SUPABASE_SERVICE_ROLE_KEY`** (server-only) from *Settings → API*.

### 2. Configure environment

Create `.env` (see `.env.example`) with:
`DATABASE_URL` (transaction pooler), `DIRECT_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`.

Verify DB + all buckets: `npx tsx --env-file=.env scripts/verify-supabase-storage.ts`

### 3. Migrate the database

```bash
npm run provider:pg        # switch prisma/schema.prisma provider to postgresql
npx prisma db push         # non-destructive schema sync
npm run build              # schema must be postgresql for the production image
```

> Before switching back to local development: `npm run provider:sqlite`.

### 4. GitHub repository

```bash
git remote add origin https://github.com/<your-username>/dteratak-bak.git
git push -u origin main
```

`.gitignore` excludes `.env`, `*.db`, `storage/`, `.next` and `node_modules` — verify with `git status` that no secrets or database files are staged before pushing.

### 5. Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new) (Next.js auto-detected).
2. Set **Environment Variables** (Production + Preview): `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL=https://<your-project>.vercel.app`
3. **Set the serverless function region to Singapore** (`sin1`) — Project Settings → Functions Region — matching the Supabase region. This cut dashboard response times by ~90% compared to the default US region.
4. Deploy. `postinstall` runs `prisma generate`; all routes use the Node.js runtime (no Edge).
5. Run schema sync once: `DATABASE_URL=<direct-url> npx prisma db push`.

Notes:
- Tracking links, WhatsApp templates and registration links use `NEXT_PUBLIC_APP_URL` (falling back to Vercel's `VERCEL_URL`), never localhost.
- Uploads go through server routes to Supabase Storage (≤5MB fits Vercel request limits). For larger files later, switch to signed direct-to-storage uploads.
- The public Contact Us page shows the profile flagged as the **designated platform contact** (`isPlatformContact`); individual owners manage their own property-level contacts separately.

### 6. Backup & recovery

- **Database**: Supabase → *Database → Backups* (daily on free tier); manual export with `pg_dump`.
- **Storage**: export critical documents periodically via the dashboard or `supabase storage` CLI.
- **Code**: Git is the source of truth; redeploy from any commit via Vercel.

---

## Known limitations (documented by design)

- Overpass (nearby-place discovery) and OSRM (routing) are free community services with shared limits; occasional downtime is handled gracefully — manual nearby-place entry and straight-line fallback always work. Results are cached in the database and only recalculated on demand.
- Direct email delivery (e.g. Resend) is not configured; email sharing uses `mailto:` drafts and Copy Message fallbacks. WhatsApp messages are pre-filled Click-to-Chat links — the sender presses Send, and the app remains the source of truth for booking/payment status.
- Recurring monthly rent billing is on-demand (`GENERATE_CHARGES`, idempotent per billing period) rather than a scheduled cron job; free-tier scheduling services are not used.
- Rate limiting uses a persistent DB-backed window shared across serverless instances (no in-memory-only limits in production).
- Refunds for manual DuitNow/bank payments are recorded by the owner — the app never claims to transfer money.
- Word (.docx) export for agreements is not implemented (PDF only).
- Direct (non-pooled) Supabase hostnames may not resolve on some networks; use the pooler hostnames as documented.

## Privacy

The application collects only information necessary for bookings and tenancies, keeps guest/tenant contact data visible only to the relevant owner, stores receipts and agreements privately, anonymises deleted accounts while retaining required transactional records, and documents its practices on the public Privacy Policy page.
