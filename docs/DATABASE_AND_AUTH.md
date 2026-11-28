# Milestone 2 — Database & Authentication Architecture

## 1. Database Schema Overview

All tables live in Cloudflare D1 (SQLite) and are defined in Drizzle ORM under `src/db/schema/`, re-exported via `src/db/schema.ts` with typed `relations`:

### Infrastructure & Authentication Tables (`src/db/schema/infra.ts`, `src/db/schema/auth.ts`)
- `infra_checks` — M1 health and CRUD smoke verification table.
- `user` — Admin/user identity (`id`, `name`, `email` unique, `email_verified`, `image`, `role` defaulting to `"user"`, `created_at`, `updated_at`).
- `session` — Server-persisted sessions (`id`, `expires_at`, `token` unique, `ip_address`, `user_agent`, `user_id` FK -> `user.id` cascade).
- `account` — Credential and provider links (`provider_id`, `account_id`, `user_id` FK -> `user.id` cascade, `password` storing `scrypt` hashes).
- `verification` — Better Auth verification tokens (`identifier`, `value`, `expires_at`).
- `rate_limit` — D1-backed sliding/fixed window counters (`id`, `key` unique, `count`, `last_request`) for stateless Worker isolates.

### Catalog, Media & Editorial Tables (`src/db/schema/catalog.ts`, `src/db/schema/site.ts`)
- `media_assets` — Provider-independent media references (`provider`, `provider_file_id` unique, `url`, `file_path`, `file_name`, `mime_type`, `size_bytes`, `width`, `height`, `alt_en`, `alt_ar`). **No image binaries are stored in D1.**
- `collections` — Bilingual collections (`slug` unique, `name_en`, `name_ar`, `description_en`, `description_ar`, `cover_media_id` & `banner_media_id` FK `set null`, `sort_order`, `is_visible`, `archived_at`).
- `products` — Bilingual catalog items without duplicating prices or SKUs (`slug` unique, `sku` unique, `status` `draft|published|archived`, `category`, `name_en/ar`, `description_en/ar`, `material_en/ar`, `dimensions_en/ar`, `price_amount` integer, `is_featured`, `is_best_seller`, `is_new_arrival`, `availability`, `sort_order`, `published_at`).
- `product_collections` — Many-to-many join (`product_id` + `collection_id` composite PK, both FK `cascade`).
- `product_variants` — Color swatches, variant SKUs, and single-store inventory (`product_id` FK `cascade`, `color_name_en/ar`, `color_hex`, `sku` unique, `stock_quantity`, `low_stock_threshold`, `availability`, `sort_order`, `is_active`).
- `product_images` — Ordered product/variant media links (`product_id` FK `cascade`, `media_asset_id` FK **`restrict`**, `variant_id` FK `set null`, `sort_order`, `is_primary`). Using `onDelete: "restrict"` prevents deleting referenced assets while in use.
- `store_settings` — Singleton (`id = "default"`) for brand name EN/AR, logo FK `set null`, WhatsApp, Instagram, contact info, `currency` (placeholder `"EGP"`), `default_language`, `supported_languages`.
- `site_content` — Singleton (`id = "default"`) for announcement bar, hero content/CTA/media, brand story, craftsmanship, About page text, and Instagram gallery links.

### Migration Inventory
- `drizzle/migrations/0000_glorious_viper.sql` — M1 `infra_checks` table.
- `drizzle/migrations/0001_easy_bromley.sql` — M2 Better Auth, catalog, media, inventory, and site tables (37 SQL statements).

---

## 2. Better Auth Compatibility Verification (`better-auth@1.7.29`)

Verified directly against installed package metadata, TypeScript definitions, Drizzle adapter internals, and local Wrangler D1 execution:
- **Framework & ORM Alignment:** `better-auth@1.7.29` peerDependencies explicitly support `next` `^16.0.0` (`16.4.6`), `react` `^19.0.0` (`19.3.1`), `drizzle-orm` `^0.45.2` (`0.45.4`), `drizzle-kit` `>=0.31.4` (`0.31.11`), and `vitest` `^5.0.0` (`5.1.2`).
- **Next.js 16 Async Request APIs:** `better-auth/next-js` (`nextCookies`, `toNextJsHandler`) awaits `headers()` and `cookies()` dynamically, skips session refresh on `RSC: 1` requests, and catches outside-request-scope calls cleanly.
- **Cloudflare Workers & Bundle Size:** Importing `betterAuth` from `better-auth/minimal` omits Kysely. Combined with Drizzle full schema and OpenNext, the compressed Worker upload size is **1253.68 KiB** (~1.22 MiB), well under the **3 MiB** Workers Free limit.
- **D1 / SQLite Adapter:** `@better-auth/drizzle-adapter` handles Cloudflare D1 `meta.changes` results natively and uses `integer(..., { mode: "timestamp_ms" })` and `integer(..., { mode: "boolean" })`.
- **Default Password Hashing (`@better-auth/utils@0.5.1/password`):** Better Auth `1.7.29` defines both `"workerd"` and `"node"` export conditions pointing to `dist/password.node.mjs`, which uses native `node:crypto.scrypt` (via `nodejs_compat`) rather than the pure-JS `@noble/hashes` fallback (`dist/password.mjs`). Verified parameters from `password.node.mjs`: `N = 16384`, `r = 16`, `p = 1`, `dkLen = 64`, `maxmem = 128 * 16384 * 16 * 2` (64 MiB), `password.normalize("NFKC")`, 16-byte random hex salt, and `${saltHex}:${keyHex}` output format.
- **Workers Free 10 ms CPU Limit & M6 Deployment Verification:** Cloudflare Workers Free enforces a **10 ms active CPU limit per request**. Local Wrangler/`workerd` wall-clock benchmarks (`~55.4 ms` average locally for `scrypt` at `N=16384, r=16, p=1`) do **not** enforce or prove deployed Workers Free CPU compliance. Actual `POST /api/auth/sign-in/email` behavior and CPU compliance must be verified on a real Cloudflare Workers Free deployment during **Milestone 6** (without reducing password hashing strength).

---

## 3. Authentication Security Decisions

- **Invite-Only / Zero Public Signup:** `emailAndPassword.disableSignUp: true` disables `/api/auth/sign-up/email`, backed by a `databaseHooks.user.create.before` hook blocking any HTTP request context (`context !== null`). `user.role` sets `input: false` so clients cannot supply or escalate roles.
- **Fail-Closed Configuration:** `resolveAuthRuntimeConfig` requires `BETTER_AUTH_SECRET` (>= 32 chars) and a valid HTTP(S) `BETTER_AUTH_URL`, refusing to fall back to default secrets.
- **Cookie Security:** `defaultCookieAttributes` enforces `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, and `useSecureCookies: true` whenever `BETTER_AUTH_URL` uses `https://`.
- **Server-Side Authorization Guards:** `requireAdmin()` and `assertAdminSession()` verify both an active Better Auth session (`401 UNAUTHORIZED`) and `session.user.role === "admin"` (`403 FORBIDDEN`).
- **D1-Backed Rate Limiting:** `rateLimit` uses `storage: "database"` with `cf-connecting-ip` extraction and a strict `/sign-in/email` rule (`max: 5` per `60` seconds) so limits persist across stateless Worker isolates.

---

## 4. Known Limitations & Notes

- **Workers Free CPU Limit Risk on Admin Login:** As noted in Section 2, `POST /api/auth/sign-in/email` runs Better Auth's default native `scrypt` (`N=16384, r=16, p=1`) only during administrator sign-in (never on storefront browsing or `get-session` checks), and deployed Workers Free 10 ms CPU compliance must be verified in Milestone 6.
- **Remote Cloudflare / Live Preview Secrets:** `wrangler.jsonc` does not embed `BETTER_AUTH_SECRET` or `BETTER_AUTH_URL`; local Wrangler preview requires `.dev.vars` (gitignored) or ephemeral `--var` flags for `/api/auth/*` routes.
- **SQLite Foreign Keys in D1:** Cloudflare D1 enforces foreign-key constraints (`PRAGMA foreign_keys = ON`), meaning `media_assets` rows referenced by `product_images` cannot be deleted (`onDelete: "restrict"`) until product image links are removed first.
- **ESLint 9 Deprecation Notice:** `eslint@9.39.5` shows an upstream deprecation warning during `npm ci`; deferred from M2 scope.
