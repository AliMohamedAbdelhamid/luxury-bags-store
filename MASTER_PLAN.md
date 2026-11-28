# MASTER IMPLEMENTATION PLAN — Luxury Handbags E-Commerce Website

> **Document Purpose:** Execution roadmap across six gated milestones, detailing objectives, deliverables, dependencies, verification strategies, technical risks, and open decisions requiring owner confirmation.
> **Rule of Engagement:** Work strictly one milestone at a time. Do not begin the next milestone without explicit owner approval and verified completion of the current milestone's acceptance criteria.

---

## 1. Milestone Overview & Dependency Chain

```
[Confirmed Decisions & Local Node.js/npm Toolchain Ready]
                    │
                    ▼
  Milestone 1: Foundation & Infrastructure
  (Next.js 16 + OpenNext + Workers + D1 + Drizzle + ImageKit Adapter + Health Check)
                    │
                    ▼
  Milestone 2: Database & Authentication
  (Full Schema + Migrations + Better Auth + Admin Protection + CRUD Tests)
                    │
                    ▼
  Milestone 3: Customer Storefront
  (Public Catalog, EN Unprefixed / AR /ar/ RTL, EGP Placeholder, WhatsApp CTA)
                    │
                    ▼
  Milestone 4: Admin Dashboard
  (Product/Collection/ImageKit Media/Inventory/Homepage/Settings CRUD & Workflows)
                    │
                    ▼
  Milestone 5: Performance, SEO & Security
  (Caching, ImageKit Optimization, Metadata/JSON-LD, Sitemap, Security Audit)
                    │
                    ▼
  Milestone 6: Final QA & Production Deployment
  (E2E Verification, EN/AR QA, Commercial ToS Check, Backup/Restore Drills, Launch)
```

---

## 2. Detailed Milestone Roadmap

### Milestone 1 — Foundation & Infrastructure
- **Objective:** Establish, verify, and document a reproducible Next.js 16 + OpenNext Cloudflare Workers foundation wired to local D1 (via Drizzle) and a provider-independent media storage interface backed by an ImageKit Forever Free adapter.
- **Dependencies:**
  - **Node.js 26 LTS with `npm`** as the preferred development runtime (use **Node.js 24 LTS** only as a fallback if a verified compatibility issue requires it) and Wrangler availability in the development shell (**currently blocked: Node.js/`npm` not installed**).
  - After installation, restart the terminal/IDE session and verify `node -v` and `npm -v`.
  - Live compatibility verification against current official docs and actual toolchain testing during M1: test the selected Node.js version against Next.js 16, `@opennextjs/cloudflare` (including verifying OpenNext compatibility and maintenance status), Wrangler, Drizzle D1, ImageKit REST API, and the full project toolchain (do not assume compatibility solely from minimum Node.js requirements).
- **Scope & Deliverables:**
  - Clean Next.js 16 + TypeScript (`strict: true`) + App Router + ESLint project scaffold using `npm`.
  - `.gitignore`, `.env.example` (placeholders only, including ImageKit variables), and npm scripts consistent with official OpenNext Cloudflare docs (`dev`, `lint`, `typecheck`, `test`, `build`, `opennextjs-cloudflare build`, `opennextjs-cloudflare preview`, `opennextjs-cloudflare deploy`).
  - `wrangler.jsonc` configured for Cloudflare Workers (`nodejs_compat`, assets binding, D1 binding).
  - Minimal Drizzle schema with an infrastructure verification table, migration pipeline (local D1), and D1 smoke test.
  - Provider-independent media storage interface (`uploadImage`, `deleteImage`, `getImageUrl`) and server-side ImageKit adapter structure (MIME/size validation, safe error handling, server-only `IMAGEKIT_PRIVATE_KEY`).
  - Minimal health-check endpoint exercising runtime connectivity.
  - Documentation: `README.md`, updated `PROJECT_BRIEF.md` and `MASTER_PLAN.md`.
- **Acceptance Criteria:**
  - `npm install`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and OpenNext Cloudflare build (`opennextjs-cloudflare build` / `npx @opennextjs/cloudflare build`) all pass without weakening checks.
  - OpenNext (`@opennextjs/cloudflare`) compatibility with Next.js 16 and current maintenance status verified and documented.
  - Actual compressed Worker bundle size recorded from the OpenNext/Wrangler build output and confirmed to be below the **3 MiB compressed Worker size limit** on the Cloudflare Workers Free plan.
  - Wrangler local dev/preview starts and health check responds cleanly.
  - Local D1 migrations apply and D1 smoke test passes.
  - ImageKit credentials are never exposed to client code; no payment methods or paid resources are activated.
- **Verification Strategy:** Automated unit/integration tests + real local Wrangler/OpenNext runtime execution of health check and D1 smoke test (distinguishing local vs. remote verification).

---

### Milestone 2 — Database & Authentication
- **Objective:** Design and migrate the full relational data model and implement secure, invite-only administrator authentication using Better Auth (subject to compatibility verification).
- **Dependencies:** Approved Milestone 1; verified Better Auth + Drizzle SQLite (`drizzle-orm/d1`) compatibility on Cloudflare Workers (`workerd`) and Next.js 16 async `cookies()`/`headers()`.
- **Scope & Deliverables:**
  - Complete Drizzle schema covering:
    - Better Auth tables (`user`, `session`, `account`, `verification`) with role field ready for future expansion.
    - Store entities: `collections`, `products`, `product_variants` (color name, swatch hex, SKU, stock quantity, availability), `media_assets` (ImageKit `fileId`, URL, provider metadata, MIME type, dimensions, alt text EN/AR), `product_images` (ordering, primary flag, optional variant link), `homepage_content` / `content_blocks`, `store_settings`.
    - Bilingual `en`/`ar` content columns or structured localization fields avoiding duplicated SKU/price/media rows.
  - Drizzle migrations generated and applied cleanly (including CLI vs. Worker-runtime Drizzle config separation if required by Better Auth/Drizzle Kit).
  - Better Auth integration with email/password sign-in, secure HTTP-only cookies, `disableSignUp` / blocked public registration, and an idempotent seed/bootstrap script for the initial admin account.
  - Server-side auth guards (`requireAdmin()`) protecting all `/admin/*` pages, admin Server Actions, and admin API routes.
  - Data-access layer and CRUD integration tests.
- **Acceptance Criteria:**
  - All tables and foreign-key/cascade/restrict rules migrate cleanly to local D1.
  - Unauthenticated requests to `/admin` and all mutation endpoints are rejected (`401`/`403`/redirect).
  - Public registration attempts fail.
  - Admin login, session persistence, logout, and authenticated CRUD operations on products/collections/variants/settings pass automated tests.
- **Verification Strategy:** Auth boundary tests (unauthenticated vs. authenticated), session cookie checks, Drizzle migration replay on fresh local D1, and CRUD integration suite.

---

### Milestone 3 — Customer Storefront
- **Objective:** Build the public luxury editorial storefront backed by live D1 data and ImageKit media URLs, with full English (LTR) and Arabic (RTL) support and WhatsApp inquiry integration.
- **Dependencies:** Approved Milestone 2; placeholder brand/product seed data (clearly marked as placeholders, with `EGP` as default placeholder currency) or real assets if provided by owner.
- **Scope & Deliverables:**
  - Typography setup (`Cormorant Garamond` / `DM Sans` for EN + harmonized Arabic font for AR) and design tokens (`#F5F0E8`, `#24201E`, `#795D50`, `#4A292D`, `#D8C8B8`, `#B49A72`).
  - Localization & RTL infrastructure (EN unprefixed `/...`, AR prefixed `/ar/...`, language switcher, `lang` & `dir="rtl"` handling, mirrored layouts/navigation/icons, localized UI dictionary, DB-driven localized content).
  - Pages:
    - `/` (Announcement bar, header, hero, featured collections, categories, featured/best sellers, new arrivals, brand story, craftsmanship, Instagram section, footer).
    - `/collections` & `/collections/[slug]` (with clean sorting suitable for ~15 products).
    - `/products` & `/products/[slug]` (multi-image gallery, variant/color selector, availability, materials, dimensions, related products, pre-filled WhatsApp inquiry link).
    - `/about` & `/contact` (database/settings-driven).
  - Loading, empty, 404, and error states across all routes.
- **Acceptance Criteria:**
  - Zero hardcoded product/collection/contact data; everything renders from D1 + ImageKit.
  - WhatsApp inquiry URLs dynamically include product name, canonical URL, selected color/variant, and SKU.
  - Both English (LTR) and Arabic (RTL) render without layout breakage, clipped text, or inverted directional controls across mobile and desktop viewports.
  - Only published products and visible collections appear publicly.
- **Verification Strategy:** Component/unit tests (WhatsApp link builder, localization helpers, visibility filters), production build + OpenNext Worker runtime checks, and responsive LTR/RTL visual & interactive inspection across viewports.

---

### Milestone 4 — Admin Dashboard
- **Objective:** Deliver a practical, secure custom admin interface allowing the store owner to manage all catalog, media, inventory, homepage content, and store settings without touching code.
- **Dependencies:** Approved Milestone 3 (M4 must only begin after M3 is reviewed and approved).
- **Scope & Deliverables:**
  - `/admin/login` and responsive `/admin` shell (navigation, sign-out, session awareness).
  - Dashboard overview (published/draft/archived counts, collection count, low-stock list, recent updates).
  - `/admin/products` (create, edit, draft/publish/archive, localized EN/AR fields, variants/colors, image upload/reorder/cover assignment, form error preservation).
  - `/admin/collections` (create, edit, reorder, visibility toggle, safe archive/delete, cover image).
  - `/admin/inventory` (quick stock and availability management per product/variant).
  - `/admin/media` (upload with MIME/size validation, preview, search/filter, usage check preventing unsafe deletion of referenced assets).
  - `/admin/settings` & homepage content manager (brand name, logo, WhatsApp, Instagram, currency, language settings, hero, featured picks, brand story, Instagram gallery).
  - Confirmation dialogs, toast/inline feedback, search, and pagination.
- **Acceptance Criteria:**
  - End-to-end workflow verified: admin logs in -> uploads images -> creates/edits product + variants -> publishes -> product and images render accurately on the public EN and AR storefronts.
  - Validation errors preserve user-entered form data.
  - Deleting an image referenced by an active product/collection is safely blocked or handled explicitly.
  - All mutations verify admin session server-side.
- **Verification Strategy:** Server Action/API authorization & validation tests plus full manual/automated browser E2E walkthrough covering login, product creation, media upload, publishing, editing, and storefront reflection.

---

### Milestone 5 — Performance, SEO & Security
- **Objective:** Harden the application for public commercial traffic within Cloudflare and ImageKit free-tier boundaries while maximizing Core Web Vitals, SEO readiness, and security posture.
- **Dependencies:** Approved Milestone 4.
- **Scope & Deliverables:**
  - Caching & revalidation strategy tuned for Cloudflare Workers + OpenNext (efficient D1 queries with proper indexes to conserve daily row-read limits).
  - Image optimization strategy within \$0 budget (ImageKit URL-based responsive sizing/format delivery within the 20 GB/month bandwidth & 3 GB storage caps, lazy loading, and client/admin compression before upload).
  - SEO deliverables: per-page localized `metadata`, Open Graph/Twitter cards, `sitemap.xml`, `robots.txt`, Product JSON-LD structured data, `hreflang` alternates for EN/AR.
  - Security review: rate limiting on login/upload/API routes, strict CSP/security headers, MIME/magic-byte upload verification, Worker bundle size & CPU audit (staying safely under free-tier 10 ms CPU / bundle thresholds).
  - Accessibility & responsive audit (keyboard nav, contrast against `#F5F0E8`/`#24201E`, semantic landmarks, alt text enforcement).
- **Acceptance Criteria:**
  - Zero critical/high security findings in code & config review; login rate-limiting and upload checks verified.
  - `sitemap.xml`, `robots.txt`, OG metadata, and Product JSON-LD validate cleanly.
  - Lighthouse / Core Web Vitals and Worker CPU/bundle metrics verified within acceptable thresholds.
- **Verification Strategy:** Automated security/header/metadata tests, bundle size inspection via Wrangler build output, Lighthouse/accessibility audits on preview Worker, and D1 query plan/index review.

---

### Milestone 6 — Final QA & Production Deployment
- **Objective:** Complete end-to-end QA, configure production Cloudflare & ImageKit resources, verify backup/recovery procedures, deploy to production, and hand over operations documentation.
- **Dependencies:** Approved Milestone 5; owner Cloudflare & ImageKit account readiness, pre-launch verification of ImageKit commercial-use eligibility, and confirmation of production store settings / real or approved launch content.
- **Scope & Deliverables:**
  - Production D1 database setup (free-tier configuration, usage alerts documented) and ImageKit Forever Free folder/credential configuration.
  - Production environment secrets configured via Wrangler (`BETTER_AUTH_SECRET`, `IMAGEKIT_PRIVATE_KEY`, initial admin bootstrap, etc.).
  - Remote D1 migrations applied and verified.
  - Production OpenNext build deployed to Cloudflare Workers (`workers.dev` or owner-provided domain if supplied later).
  - Backup & portability tooling/documentation: D1 export (`wrangler d1 export`) & restore drill, CSV catalog export verification, independent ImageKit media backup procedure.
  - Final Owner Handover Guide (how to log in, add products, manage variants/images, update WhatsApp/Instagram, monitor free-tier quotas, and run backups).
- **Acceptance Criteria:**
  - All functional, bilingual (EN/AR RTL), admin, media, and security E2E checks pass against the **live deployed Cloudflare Worker URL** (not only locally).
  - ImageKit Forever Free commercial-use eligibility verified prior to launch.
  - Backup and restore procedure executed and verified on a test target.
  - Zero secrets in git history or client bundles; clean final repository state.
- **Verification Strategy:** Full live-URL E2E smoke & regression suite, remote D1 + ImageKit integrity checks, and executed backup/restore verification.

---

## 3. Technical Risks, Contradictions & Mitigations

| # | Area | Risk / Potential Contradiction | Impact | Proposed Mitigation |
|---|---|---|---|---|
| 1 | **ImageKit Forever Free Limits & Commercial-Use Verification** | ImageKit Forever Free enforces **3 GB media storage**, **20 GB monthly bandwidth**, **25 MB max image upload**, and **2 users** (no credit card required). Bandwidth exhaustion stops serving media until the monthly reset. Commercial-use eligibility must be explicitly verified before launch. | Media outage if 20 GB/mo bandwidth is exceeded, or compliance risk if commercial terms change. | Enforce strict file size/dimension limits and WebP optimization on upload, track bandwidth/storage usage proactively, use responsive ImageKit transforms (`f-auto`, `q-auto`, width sizing), and confirm ImageKit ToS commercial eligibility before Milestone 6 launch. |
| 2 | **ImageKit Private Key & Worker Compatibility** | ImageKit Node SDKs may pull Node-only helpers (`fs`, `crypto`, `axios`/`form-data`), risking Worker bundle bloat or runtime incompatibility. Meanwhile, exposing `IMAGEKIT_PRIVATE_KEY` to the browser compromises the media account. | Worker build/size errors or credential leak. | Use a lightweight server-only ImageKit adapter built on standard Web `fetch`, `FormData`, and `btoa()` against ImageKit REST APIs (`upload.imagekit.io/api/v1/files/upload` and `api.imagekit.io/v1/files/{fileId}`), keeping `IMAGEKIT_PRIVATE_KEY` strictly in server env/Wrangler secrets. |
| 3 | **Workers Free Tier Limits (10 ms CPU, 100k req/day, 3 MiB Compressed Bundle)** | Workers Free enforces **10 ms active CPU time per request**, **100,000 requests/day** (returns `Error 1027` when exceeded), and a **3 MiB compressed Worker bundle size limit**. Next.js + Better Auth + Drizzle can produce large server bundles. | `Error 1027` downtime under traffic spikes, CPU limit errors (`1102`), or deployment failure if the compressed Worker exceeds 3 MiB. | Serving product media directly via ImageKit CDN offloads image traffic from Workers' 100k/day quota. During M1 (and subsequent milestones), record the actual compressed Worker bundle size from Wrangler/OpenNext output, confirm it stays below **3 MiB**, keep dependencies minimal/tree-shaken, and apply HTTP caching headers on public pages without upgrading to a paid plan. |
| 4 | **D1 Free Tier Row-Read Accounting** | D1 Free allows **5,000,000 rows read/day** and **100,000 rows written/day** (queries fail with errors until 00:00 UTC reset if exceeded). Rows read count *scanned* rows, not returned rows. | Poorly indexed queries or uncached homepage polls can exhaust daily read limits. | Enforce indexes on `slug`, `status`, `collection_id`, `sort_order`, and `session.token` in Milestone 2; cache public storefront reads responsibly. |
| 5 | **Better Auth CLI vs. Cloudflare D1 Runtime** | Better Auth CLI / Drizzle Kit expect a local static DB driver (`better-sqlite3` / local SQLite file) at build/generation time, whereas runtime Worker execution uses `env.DB` (`drizzle-orm/d1`). | Migration generation friction if coupled carelessly. | Isolate a runtime `createAuth(env)` factory for Workers (`drizzle-orm/d1`) and keep a clean `drizzle.config.ts` / local Wrangler D1 migration workflow. Verify exact Better Auth + Next.js 16 compatibility at the start of Milestone 2. |
| 6 | **Next.js 16 Async Request APIs & OpenNext Caching** | In Next.js 16, `cookies()` and `headers()` are async, and OpenNext `getCloudflareContext()` requires `{ async: true }` in SSG/build scopes. Also, OpenNext ISR tag caching with KV is eventually consistent (up to ~60s) unless backed by D1/Durable Objects. | Stale storefront content after admin edits or runtime errors if sync APIs are used. | Standardize async `cookies()`/`headers()` and `getCloudflareContext({ async: true })` patterns in Milestone 1; prefer dynamic SSR + targeted HTTP caching or D1-backed revalidation for immediate admin-to-storefront updates. |
| 7 | **Local Development Environment (Active Blocker)** | Shell check confirmed `node`, `npm`, `pnpm`, and `npx` are **not installed / not on PATH** in this Windows environment (`winget.exe` is available). | Milestone 1 commands cannot execute until Node.js + `npm` are installed and exposed on `PATH`. | Install **Node.js 26 LTS with `npm`** (preferred; use **Node.js 24 LTS** only as a fallback if a verified compatibility issue requires it) via `winget` or `nodejs.org`, restart the terminal/IDE session, verify `node -v` and `npm -v`, and during M1 actively test the selected version against Next.js 16, OpenNext Cloudflare, Wrangler, and the full project toolchain rather than assuming compatibility from minimum Node.js requirements. |
| 8 | **OpenNext vs. Vinext Ecosystem Trade-Off** | Current Cloudflare documentation (October/November 2026) recommends **Vinext** for new Next.js applications and presents **OpenNext** (`@opennextjs/cloudflare`) as a maintenance path. | Potential slower upstream OpenNext feature cadence or future Next.js 16 patch compatibility gaps if unverified. | Approved architecture remains **Next.js 16 + `@opennextjs/cloudflare` + Cloudflare Workers**; **Vinext remains explicitly prohibited** unless the owner separately approves reopening this decision. During M1, verify `@opennextjs/cloudflare` compatibility and current maintenance status against Next.js 16 without silently migrating, replacing, or introducing Vinext. |

---

## 4. Confirmed Decisions & Pre-Launch / Open Items

### Confirmed Decisions (Locked — Do Not Reopen)
- **Framework & Hosting:** Next.js 16 (App Router), strict TypeScript, OpenNext (`@opennextjs/cloudflare`), Cloudflare Workers.
- **Database & ORM:** Cloudflare D1 + Drizzle ORM.
- **Authentication (M2):** Better Auth with Drizzle/D1.
- **Media Storage:** ImageKit Forever Free replaces Cloudflare R2 completely, accessed behind a provider-independent application storage interface (no R2 bindings, dependencies, configuration, or production storage references).
- **Package Manager:** `npm`.
- **Cost & Billing Policy:** No payment method or paid service may be activated without explicit owner approval.
- **Bilingual URL Strategy:** English URLs are **unprefixed** (`/`, `/products/...`); Arabic URLs use the **`/ar/` prefix** (`/ar`, `/ar/products/...`).
- **Default Placeholder Currency:** **`EGP`** (until updated by the owner via Store Settings in Milestone 4).
- **Milestone Cadence:** Strictly sequential: **M1 → M2 → M3 → M4 → M5 → M6** (M4 begins only after M3 approval).

### Mandatory Pre-Launch Verification & Current Blockers
1. **Local Toolchain Blocker (Blocks M1 Execution):** **Node.js 26 LTS with `npm`** (or **Node.js 24 LTS** only as a fallback if a verified compatibility issue requires it) must be installed, verified via `node -v` and `npm -v` after restarting the terminal/IDE session, and tested during M1 against Next.js 16, OpenNext Cloudflare, Wrangler, and the actual project toolchain (never assuming compatibility solely from minimum Node.js requirements).
2. **Pre-Launch Commercial Eligibility Check (Blocks M6 Launch):** Verify ImageKit Forever Free commercial-use eligibility against ImageKit's current Terms of Service prior to public commercial launch.
3. **Future Milestone Inputs (Not Blocking M1):** Real brand name, logo, final product catalog/pricing, WhatsApp/Instagram contact handles, and Cloudflare/ImageKit production account readiness for M6.

---

## 5. Practical Recommendations (Non-Intrusive Improvements)

1. **Client/Admin-Side Image Pre-Optimization Before ImageKit Upload:** Resizing and converting oversized raw product photos to WebP/JPEG in the admin browser (e.g., max 2000px dimension, well below ImageKit's 25 MB upload limit) keeps ImageKit's 3 GB storage cap sustainable while letting ImageKit handle responsive delivery transforms (`f-auto`, `q-auto`, target widths) within the 20 GB/month bandwidth allowance.
2. **Typed Lightweight Dictionary + DB Localization:** For ~15 products and 7 public pages, a lightweight typed dictionary (`en.ts` / `ar.ts`) for static UI chrome combined with `*_en` / `*_ar` database columns for dynamic catalog content avoids heavy i18n runtime bloat (helping Workers bundle size and CPU limits).
3. **Early Free-Tier Monitoring & Hard Application Guards:** Monitor Cloudflare Workers/D1 and ImageKit Forever Free usage quotas regularly, and enforce strict upload file-type/size limits, maximum image counts per product, and login rate limiting in application code to protect free-tier quotas.

---

## 6. Milestone Verification Standard

No milestone will be marked complete unless **all** of the following are verified and reported transparently:
- Clean TypeScript (`tsc --noEmit`) and ESLint checks with zero suppressed errors.
- Automated unit/integration tests covering the milestone's new logic and security boundaries.
- Successful production Next.js build and OpenNext Cloudflare Worker build (`opennextjs-cloudflare build` / `npx @opennextjs/cloudflare build`), with the actual compressed Worker bundle size recorded and confirmed below the **3 MiB** Free-plan limit.
- Real execution against the local Wrangler/Workers runtime (and remote Cloudflare URL when authorized), distinguishing clearly between **local** and **remote** verification results.
- Updated documentation and an explicit acceptance checklist with observed command outputs.
