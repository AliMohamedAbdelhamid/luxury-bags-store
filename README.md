# Luxury Bags Store — Milestone 1 Foundation

Commercial luxury women's leather handbag catalog and brand platform foundation.  
**Current Stage:** Milestone 1 (Foundation & Infrastructure). Customer storefront, admin dashboard, authentication, and full catalog schemas are scheduled for subsequent milestones.

---

## Architecture & Responsibilities

| Responsibility | Technology | Notes |
|---|---|---|
| Web Framework | Next.js 16 (App Router) | Server-first rendering and route handlers |
| Language | TypeScript (strict mode) | `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` |
| Package Manager | npm | Reproducible `package-lock.json` |
| Cloud Adapter | `@opennextjs/cloudflare` | Compiles Next.js 16 for Cloudflare Workers (`opennextjs-cloudflare build`) |
| Hosting / Runtime | Cloudflare Workers | Free tier (`workers.dev`; no custom domain required in M1) |
| Relational Database | Cloudflare D1 (SQLite) | Accessed via Drizzle ORM (`drizzle-orm/d1`) |
| Media Storage | ImageKit Forever Free | Server-side adapter (`import "server-only"`) behind `MediaStorageProvider` interface; no R2 used |
| Migrations & CLI | Drizzle Kit + Wrangler | Separate schema migration tooling from runtime Worker bindings |
| Testing | Vitest | Unit tests + local Wrangler D1 smoke test runner |
| Planned Auth (M2) | Better Auth | Planned for Milestone 2 with Drizzle/D1 |

---

## Prerequisites

- **Node.js:** `26 LTS` (verified on `v26.13.1`; use `24 LTS` only as a fallback if a verified compatibility issue requires it)
- **npm:** `11.x` (verified on `11.20.0`)
- **npm Install Scripts:** `package.json` explicitly pins `allowScripts` for `esbuild` and `workerd` (needed by Vite/Vitest, Drizzle Kit, and Wrangler/Miniflare) without enabling arbitrary lifecycle scripts for other packages.
- **Platform Note:** `@opennextjs/cloudflare` maintainers list native Windows as lower-priority compared to Linux/WSL and print a build warning; native Windows build and local preview succeeded in M1, and WSL remains the fallback if platform-specific runtime issues appear later.

---

## Installation & Environment Setup

1. Install dependencies cleanly from the lockfile:
   ```bash
   npm ci
   ```
   *(Use `npm install` when adding or updating packages.)*
2. Generate Cloudflare Worker binding types (required before running `npm run typecheck`):
   ```bash
   npm run cf-typegen
   ```
3. Environment variables:
   - Reference [`.env.example`](./.env.example) for required variable names.
   - Never commit `.env`, `.env.*`, or `.dev.vars` files, and never expose `IMAGEKIT_PRIVATE_KEY` to client-side code (`NEXT_PUBLIC_*`).
   - For local Wrangler Worker preview with real ImageKit credentials later, place server secrets in `.dev.vars` (gitignored). Placeholder values are sufficient for M1 local checks.

---

## Local D1 Migrations & Smoke Test

1. Generate SQL migrations from `src/db/schema.ts` (when schema changes):
   ```bash
   npm run db:generate
   ```
2. Apply migrations to the local Wrangler D1 database (`.wrangler/state/v3/d1`):
   ```bash
   npm run db:migrate:local
   ```
3. Run the local D1 CRUD smoke test (`insert -> read -> update -> delete` via `runD1SmokeTest` and Wrangler `getPlatformProxy`):
   ```bash
   npm run db:smoke:local
   ```

> **Remote Deployment Safeguard (`wrangler.jsonc`):** `wrangler.jsonc` uses a placeholder `database_id` (`00000000-0000-0000-0000-000000000000`) for local development and dry-run checks. **You must create a real D1 database and replace `database_id` in `wrangler.jsonc` before any future remote `deploy` (Milestone 6).**

---

## Local Development & Verification Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js local development server (with `initOpenNextCloudflareForDev`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run test` | Run Vitest unit tests (`tests/**/*.test.ts`) |
| `npm run build` | Run Next.js production build |
| `npm run build:cf` | Build the OpenNext Cloudflare Worker bundle (`opennextjs-cloudflare build`) |
| `npm run preview` | Build and start local Cloudflare Workers runtime via OpenNext/Wrangler |
| `npm run db:generate` | Generate Drizzle SQL migrations from `src/db/schema.ts` |
| `npm run db:migrate:local` | Apply migrations to the local Wrangler D1 database |
| `npm run db:smoke:local` | Run real local D1 CRUD smoke test against local Wrangler D1 |
| `npm run deploy` | Build and deploy to Cloudflare Workers (blocked until real D1 ID is configured; not executed in M1) |

---

## Health Endpoint

- `GET /api/health`
- Returns JSON separating:
  - `checks.application` (Worker/Node runtime status)
  - `checks.database` (Cloudflare D1 binding + `infra_checks` table query status)
- Returns `Cache-Control: no-store`, HTTP `200` when both succeed, and HTTP `503` (`status: "degraded"`) if D1 connectivity fails. No secrets or sensitive config values are returned.

---

## Free-Tier Constraints & Pre-Launch Checks

- **Cloudflare Workers Free:** 100,000 requests/day (`Error 1027` when exceeded), 10 ms CPU time per request, and **3 MiB compressed Worker bundle limit**.
- **Cloudflare D1 Free:** 5,000,000 rows read/day (counted by scanned rows), 100,000 rows written/day, 500 MB per database (queries fail until `00:00 UTC` reset if exceeded).
- **ImageKit Forever Free:** 3 GB media storage, 20 GB monthly bandwidth, 25 MB max image upload, 2 ImageKit account users, no credit card required. Bandwidth exhaustion stops serving media until monthly reset; **commercial-use eligibility must be verified against ImageKit's Terms of Service before Milestone 6 launch**.
