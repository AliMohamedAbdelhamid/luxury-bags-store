# PROJECT BRIEF — Luxury Handbags E-Commerce Website

> **Document Purpose:** Primary reference defining the business vision, functional requirements, visual direction, technical architecture, security posture, cost policy, and governance rules for the Luxury Handbags E-Commerce Website.
> **Status:** Approved architecture and planning baseline (ImageKit Forever Free media storage, `npm`, unprefixed EN / `/ar/` AR URLs, `EGP` placeholder currency, strictly sequential M1 → M6).
> **Note on Business Assets:** Brand name, logo, actual product catalog, pricing, contact handles, and real product photography are intentionally omitted until provided by the business owner. Clearly labeled placeholders must be used during development, with **`EGP`** as the temporary placeholder currency.

---

## 1. Project Overview & Business Model

This project is a **production commercial website** (not a portfolio or demo) for a small luxury women's leather handbag brand.

- **Initial Scale:** ~15 products at launch, architected cleanly so the brand can expand without a rebuild.
- **Core Purpose:** Establish an editorial online brand presence and product catalog communicating quality, craftsmanship, elegance, and trust.
- **Purchasing & Inquiry Flow:**
  - Customers browse collections and products, inspect details, and select colors/variants.
  - Customers initiate inquiries or purchases directly via **WhatsApp** (pre-filled product inquiry message) and **Instagram**.
  - **Explicitly Excluded in v1:** Online payment processing, traditional shopping cart/checkout flow, customer accounts, and multi-warehouse inventory.

---

## 2. Project Objectives

1. Deliver a refined, editorial luxury handbag website on desktop and mobile.
2. Provide an intuitive, fast catalog and product discovery experience.
3. Empower the store owner to manage products, collections, variants, media, homepage sections, and store settings via a custom admin dashboard—without editing code.
4. Support **English (default, LTR)** and **Arabic (full RTL)** cleanly across layout, navigation, typography, forms, and directional icons.
5. Keep recurring infrastructure costs at **\$0 initially** within free-tier allowances, without violating provider terms or hiding commercial intent.
6. Maintain strong security, backup/data portability, and clean maintainability.

---

## 3. Design Direction & Brand Identity

### Aesthetic Direction
- **Theme:** *Luxury Editorial — Modern Feminine Luxury — Quiet Luxury*
- **Qualities:** Minimal, refined, editorial, image-focused, modern, consistent, easy to navigate.
- **Anti-Patterns to Avoid:** Generic e-commerce templates, excessive gradients or animations, unnecessary glassmorphism, overly decorative elements, excessive rounded cards, cluttered grids, heavy walls of text, overuse of gold.

### Initial Color Palette

| Role / Name | Hex | Usage Guidance |
|---|---|---|
| Warm Ivory | `#F5F0E8` | Primary light canvas / foundation |
| Espresso | `#24201E` | Primary dark ink / foundation |
| Leather Taupe | `#795D50` | Supporting neutral / accent |
| Deep Burgundy | `#4A292D` | Supporting accent |
| Soft Nude | `#D8C8B8` | Supporting surface / subtle contrast |
| Muted Gold | `#B49A72` | Sparing luxury accent |

Warm Ivory and Espresso form the visual foundation; supporting hues must be used sparingly and intentionally, never in equal proportion.

### Typography
- **English Headings:** `Cormorant Garamond` (alternative: `Playfair Display`)
- **English Body & UI:** `DM Sans`
- **Arabic Typography:** Must be paired with an intentional, readable Arabic typeface harmonized with the English editorial aesthetic (never forced onto Latin-only fonts).

### Photography & Media Capabilities
- Multiple images per product (angles, detail shots, color/variant imagery).
- Custom image ordering and primary/cover image selection.
- AI-assisted product photography workflows may be used externally, but the website must **not** depend on paid AI image-generation services.

---

## 4. Website Structure (Customer Storefront)

Real multi-page App Router architecture (not a single-page mockup):

1. **Home (`/`)**
   - Announcement bar
   - Main navigation/header
   - Editorial hero (image + CTA)
   - Featured collections
   - Product categories
   - Best sellers / featured products
   - New arrivals
   - Brand story section
   - Craftsmanship / materials section
   - Instagram gallery / social section
   - Footer (navigation + business contact info)
   - Key homepage sections editable via the Admin Dashboard.
2. **Collections (`/collections`)**
   - All visible collections with name, cover image, optional short description, and link.
3. **Collection Detail (`/collections/[slug]`)**
   - Collection title, description, optional banner image, responsive product grid, and simple sorting/filtering appropriate for ~15 products.
4. **Products Catalog (`/products`)**
   - Responsive product grid showing image, name, price, color indicators, new/bestseller badges, and links to detail pages.
5. **Product Detail (`/products/[slug]`)**
   - Multi-image gallery (main + secondary images), name, price & currency, description, color/variant selector, material details, dimensions, availability status, related products, and a **WhatsApp Inquiry Button**.
   - **WhatsApp Pre-Filled Message:** Includes product name, product URL, selected color/variant, and SKU (if present). Framed clearly as an inquiry/purchase conversation starter, not a confirmed order.
6. **About (`/about`)**
   - Brand identity, philosophy, materials, and craftsmanship; editable via Admin Dashboard.
7. **Contact (`/contact`)**
   - WhatsApp, Instagram, and owner-configured contact channels.

---

## 5. Bilingual & RTL Requirements

- **Languages:** English (default) and Arabic.
- **Full RTL Support:** Text direction (`dir="rtl"`), navigation alignment, layout mirroring, product grids, forms, directional icons/chevrons, controls, typography, and mobile menus.
- **URL Strategy (Confirmed):** English routes are **unprefixed** (`/`, `/collections`, `/collections/[slug]`, `/products`, `/products/[slug]`, `/about`, `/contact`), and Arabic routes use the **`/ar/` prefix** (`/ar`, `/ar/collections`, `/ar/collections/[slug]`, `/ar/products`, `/ar/products/[slug]`, `/ar/about`, `/ar/contact`).
- **Data Modeling:** Shared business entities (SKUs, prices, stock, images) must not be duplicated per language; localized fields (`en`/`ar`) sit cleanly alongside shared product attributes.

---

## 6. Custom Admin Dashboard

Admin routes (all protected; **no public registration**):
- `/admin/login`
- `/admin` (Overview)
- `/admin/products`
- `/admin/collections`
- `/admin/inventory`
- `/admin/media`
- `/admin/settings`

### Required Capabilities
- **Overview:** Practical counts (total, published, draft products, collections, low-stock items, recent updates). No fake sales analytics.
- **Products:** Create, edit, archive, publish/unpublish, draft states, localized names/descriptions, prices, SKUs, materials, dimensions, collection assignments, variant/color management, availability, and image associations.
- **Image Management:** Multi-upload, preview, reorder, cover image selection, unlink/remove, media reuse, file type/size validation.
- **Collections:** Create, edit, archive/safe-delete, cover image, product assignment, display order, visibility toggle.
- **Variants & Inventory:** Color name, display swatch value, SKU, stock quantity, availability status. Single-store inventory (no multi-location warehouse complexity).
- **Media Library:** Central gallery with previews, metadata, search/filter, reuse tracking, and safe deletion guards when referenced by products/collections.
- **Homepage Content Management:** Practical structured fields (hero title/description/image/CTA, featured collections/products, brand story, Instagram links/gallery)—not an over-engineered page builder.
- **Settings:** Brand name, logo, WhatsApp number, Instagram URL, contact details, currency (default placeholder: `EGP` until configured by the owner), default & supported languages. Zero hardcoded business contact strings in code.

*Note on Roles:* Single store administrator initially, designed cleanly so role expansion remains possible later.

---

## 7. Technical Architecture

| Layer / Responsibility | Selected Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict mode) |
| Package Manager | npm |
| Cloud Adapter | OpenNext (`@opennextjs/cloudflare`) |
| Hosting & Runtime | Cloudflare Workers (`workers.dev` initially; no custom domain required yet) |
| Relational Database | Cloudflare D1 (SQLite) |
| Object / Image Storage | ImageKit Forever Free (media stored in ImageKit behind a provider-independent storage interface; file IDs & URLs stored in D1) |
| ORM & Migrations | Drizzle ORM + Drizzle Kit |
| Local Dev & Deploy CLI | Wrangler |
| Future Authentication | Better Auth with Drizzle/D1 (planned for Milestone 2) |

### Architectural Constraints
- **Explicitly Prohibited:** Vercel, Supabase, Cloudflare R2, Vinext, Docker, Kubernetes, Redis, microservices, FastAPI, unnecessary dependencies, paid services without approval.
- Keep all database access and privileged ImageKit operations (upload, delete, private API key usage) strictly server-side; zero secrets in client bundles or version control.
- Separate domain/business logic from Cloudflare-specific and ImageKit-specific infrastructure details via a clean application-level media storage interface.
- Enforce ImageKit Forever Free plan boundaries (3 GB media storage, 20 GB monthly bandwidth, 25 MB max image upload, 2 ImageKit account users, no credit card required) and verify commercial-use eligibility against ImageKit's current Terms of Service before public launch.

---

## 8. Security, Performance, SEO & Data Portability

- **Security:** Server-side auth checks on all admin routes/mutations, secure HTTP-only session cookies, no public signup, input & upload validation (MIME/magic-byte & size limits), parameterized ORM queries, safe error handling, and practical rate limiting where feasible.
- **Performance & SEO:** Mobile-first responsive UI, WebP/AVIF support, lazy loading, minimal client JS, sensible caching, clean slugs, metadata, Open Graph tags, `sitemap.xml`, `robots.txt`, product structured data (JSON-LD), accessible semantics, and descriptive alt text.
- **Backup & Portability:** Documented D1 SQL/data export & restore procedures, CSV product/collection export considerations, and independent ImageKit media backup/export procedures (using stored ImageKit URLs/file IDs). Never rely solely on provider time-travel windows.

---

## 9. Cost & Governance Policy

- **Zero-Cost Baseline:** Target \$0/month using Cloudflare free offerings and ImageKit Forever Free. Never add a payment method, enable paid plans, activate paid add-ons, or purchase a domain without explicit owner approval.
- **Transparency on Limits:** Every service's free-tier quota, enforcement behavior, and scaling triggers must be documented before deployment, including verifying ImageKit Forever Free commercial-use eligibility as a mandatory pre-launch check.
- **Delivery Cadence:** Six strictly sequential milestones (`M1 → M2 → M3 → M4 → M5 → M6`); each requires verified test evidence and explicit owner approval before the next milestone begins.
