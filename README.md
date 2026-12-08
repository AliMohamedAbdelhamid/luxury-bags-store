# Luxury Bags Store — Bilingual Storefront, Database & Infrastructure

Commercial luxury women's leather handbag catalog and brand platform.  
**Current Stage:** Milestones 1–5 complete (Foundation, D1 + Better Auth, Bilingual EN/AR Storefront, Admin Console, Security/Performance/SEO/Accessibility); Milestone 6 handover documentation prepared.

---

## Architecture & Responsibilities

| Responsibility | Technology | Notes |
|---|---|---|
| Web Framework | Next.js 16 (App Router) | Server-first rendering and route handlers |
| Language | TypeScript (strict mode) | `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` |
| Package Manager | npm | Reproducible `package-lock.json` |
| Cloud Adapter | `@opennextjs/cloudflare` | Compiles Next.js 16 for Cloudflare Workers (`opennextjs-cloudflare build`) |
| Hosting / Runtime | Cloudflare Workers | Free tier (`workers.dev`; 3 MiB compressed bundle limit) |
| Relational Database | Cloudflare D1 (SQLite) | Accessed via Drizzle ORM (`drizzle-orm/d1`) |
| Authentication | Better Auth (`better-auth/minimal`) | Invite-only admin auth with Drizzle/D1 + Better Auth default `scrypt` (`password.node`) |
| Media Storage | ImageKit Forever Free | Server-side adapter (`import "server-only"`) behind `MediaStorageProvider`; no R2 used |
| Migrations & CLI | Drizzle Kit + Wrangler | Separate schema migration tooling from runtime Worker bindings |
| Testing | Vitest | Fast unit tests + local Wrangler D1 integration & smoke tests |

See [docs/DATABASE_AND_AUTH.md](./docs/DATABASE_AND_AUTH.md) for the complete M2 schema inventory, Better Auth compatibility notes, and security architecture, [docs/D1_BACKUP_AND_RESTORE.md](./docs/D1_BACKUP_AND_RESTORE.md) for database export/restore procedures, and [docs/OWNER_HANDOVER_GUIDE.md](./docs/OWNER_HANDOVER_GUIDE.md) for day-to-day store management.

---

## Prerequisites

- **Node.js:** `26 LTS` (verified on `v26.13.1`; use `24 LTS` only as a fallback if a verified compatibility issue requires it)
- **npm:** `11.x` (verified on `11.20.0`)
- **npm Install Scripts:** `package.json` pins `allowScripts` strictly for `esbuild` and `workerd`.
- **Platform Note:** `@opennextjs/cloudflare` prints a native-Windows compatibility warning recommending WSL if runtime issues arise; M1 and M2 builds and local Worker previews succeeded natively on Windows.

---

## Installation & Environment Setup

1. Install dependencies cleanly from the lockfile:
   ```bash
   npm ci
   ```
2. Generate Cloudflare Worker binding types (required before `npm run typecheck`):
   ```bash
   npm run cf-typegen
   ```
3. Configure local environment variables:
   - Reference [`.env.example`](./.env.example) for required variables:
     - `IMAGEKIT_URL_ENDPOINT`, `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_UPLOAD_FOLDER`, `IMAGEKIT_PRIVATE_KEY`
     - `BETTER_AUTH_SECRET` (at least 32 random characters; generate with `openssl rand -base64 32`)
     - `BETTER_AUTH_URL` (e.g., `http://127.0.0.1:8787` for local Wrangler preview, `https://...` in production)
     - `NEXT_PUBLIC_SITE_URL` (canonical public origin for `sitemap.xml`, `robots.txt`, Open Graph, and JSON-LD; e.g., `http://127.0.0.1:8787` locally or `https://...` in production)
   - Place local Worker secrets in `.dev.vars` (gitignored). Never commit `.env`, `.env.*`, or `.dev.vars`, and never expose `IMAGEKIT_PRIVATE_KEY` or `BETTER_AUTH_SECRET` via `NEXT_PUBLIC_*`.

---

## Database Schema & Migration Workflow

The schema is organized under `src/db/schema/` and exported through [`src/db/schema.ts`](./src/db/schema.ts):
- **Infra:** `infra_checks`
- **Better Auth:** `user`, `session`, `account`, `verification`, `rate_limit`
- **Catalog & Media:** `media_assets`, `collections`, `products`, `product_collections`, `product_variants`, `product_images`
- **Site & Settings:** `store_settings`, `site_content`

### Migration Commands

1. Generate SQL migrations after schema edits:
   ```bash
   npm run db:generate
   ```
2. Apply migrations to the local Wrangler D1 database (`.wrangler/state/v3/d1`):
   ```bash
   npm run db:migrate:local
   ```
3. Seed placeholder/demo bilingual storefront data into local D1 (optional, clearly marked placeholder content with `EGP` currency):
   ```bash
   npm run db:seed:demo:local
   ```
4. Verify local D1 schema, CRUD, and auth integration:
   ```bash
   npm run db:smoke:local
   npm run test:d1
   ```

> **Remote Deployment Safeguard (`wrangler.jsonc`):** `wrangler.jsonc` uses a placeholder `database_id` (`00000000-0000-0000-0000-000000000000`) for local development and dry-run checks. **You must create a real D1 database and replace `database_id` in `wrangler.jsonc` before any future remote `deploy` (Milestone 6).**

---

## Initial Administrator Provisioning (Invite-Only)

Public registration is disabled (`emailAndPassword.disableSignUp: true` plus a `databaseHooks.user.create.before` guard). No default admin account or hardcoded password exists in source code or migrations.

To provision or update your **local** administrator credentials interactively (email, display name, and masked password stored hashed in local D1, plus automatic gitignored `.dev.vars` generation):

```bash
npm run admin:setup:local
```

Re-run `npm run admin:setup:local` anytime to change your local administrator email or password (prior local sessions are revoked cleanly on credential update).

For non-interactive / scripted local seeding via environment variables after `npm run db:migrate:local`:

```powershell
$env:ADMIN_SEED_EMAIL="admin@your-domain.example"
$env:ADMIN_SEED_NAME="Store Administrator"
$env:ADMIN_SEED_PASSWORD="replace_with_a_strong_12_plus_char_password"
npm run auth:provision:local
```

- Passwords must be 12–128 characters and are hashed using Better Auth's default `scrypt` implementation (`N=16384, r=16, p=1, dkLen=64`).
- `provisionAdminUser` refuses to create a second admin automatically if an `"admin"` user already exists.
- Never commit or hardcode credentials in `.env.example`, scripts, or documentation.

---

## Verification Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js local development server |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run test` | Run deterministic Vitest unit tests (`tests/*.test.ts`) |
| `npm run test:d1` | Run real local Wrangler D1 schema, CRUD, and Better Auth integration tests |
| `npm run db:smoke:local` | Run local D1 `infra_checks` CRUD smoke test |
| `npm run build` | Run Next.js production build |
| `npm run build:cf` | Build the OpenNext Cloudflare Worker bundle (`opennextjs-cloudflare build`) |
| `npm run preview` | Build and start local Cloudflare Workers runtime via OpenNext/Wrangler |
| `npm run db:generate` | Generate Drizzle SQL migrations |
| `npm run db:migrate:local` | Apply migrations to local Wrangler D1 |
| `npm run db:seed:demo:local` | Seed idempotent placeholder storefront data (`EGP` demo catalog) into local D1 |
| `npm run admin:setup:local` | Interactive local admin email/name/password setup + `.dev.vars` check |
| `npm run auth:provision:local` | Provision initial admin account in local D1 via env vars |
| `npm run deploy` | Build and deploy to Cloudflare Workers (blocked until real D1 ID; not run in M2) |

---

## Health & Auth Endpoints

- `GET /api/health` — Checks application runtime and D1 connectivity (`200` healthy / `503` degraded, `Cache-Control: no-store`, zero secrets returned).
- `GET|POST /api/auth/[...all]` — Better Auth route handler (`sign-in/email`, `get-session`, `sign-out`; public `sign-up/email` disabled).

---

## Free-Tier Constraints & Pre-Launch Checks

- **Cloudflare Workers Free:** 100,000 requests/day (`Error 1027` when exceeded), 10 ms CPU time per request, and **3 MiB compressed Worker bundle limit**.
- **Cloudflare D1 Free:** 5,000,000 rows read/day (counted by scanned rows), 100,000 rows written/day, 500 MB per database (queries fail until `00:00 UTC` reset if exceeded).
- **ImageKit Forever Free:** 3 GB media storage, 20 GB monthly bandwidth, 25 MB max image upload, 2 ImageKit account users, no credit card required. Bandwidth exhaustion stops serving media until monthly reset; **commercial-use eligibility must be verified against ImageKit's Terms of Service before Milestone 6 launch**.
