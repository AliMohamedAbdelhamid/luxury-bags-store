# Store Owner Handover Guide

This guide explains how to manage your storefront content, products, inventory, media, and settings using the Admin Console without touching any code.

---

## 1. Signing In & Navigating the Admin Console

- **Admin URL:** `/admin/login` (for example, `https://your-domain.com/admin/login`).
- Sign in with the administrator email and password configured for your environment.
- Public sign-up is disabled; only provisioned admin accounts can enter `/admin`.
- **Login rate limit:** Repeated failed sign-in attempts (more than 5 within 60 seconds) temporarily block login attempts for security.
- The **Admin Console** runs in English (`LTR`), while your **public storefront** automatically serves both **English (`/`)** and **Arabic (`/ar`, RTL)**.
- Use the left sidebar (or **Menu** button on mobile) to switch between **Overview**, **Products**, **Collections**, **Inventory**, **Media**, and **Settings**, or click **View Storefront** to preview public pages. Click **Sign Out** in the bottom of the sidebar when finished on shared devices.

---

## 2. Managing Your Catalog

### Dashboard Overview (`/admin`)
Shows live counts of **Published**, **Draft**, and **Archived** products, **Collections**, **Low-Stock** alerts, and recently updated products.

### Products (`/admin/products`)
1. Click **+ New Product** (`/admin/products/new`) or select an existing product to edit.
2. **Bilingual Product Information:** Enter English and Arabic titles, descriptions, materials, and dimensions.
3. **Catalog, Pricing & Badges:**
   - Set **Price** (stored as whole currency units in your configured currency, default `EGP`).
   - Optionally assign a **Category**, unique **SKU**, sort order, and homepage badges (**Featured**, **Best Seller**, **New Arrival**).
   - Assign optional **Collections** (products work cleanly even with zero collections assigned).
4. **Publishing Status:**
   - **Draft:** Hidden from the public storefront while editing.
   - **Published:** Visible on `/`, `/products`, search engines (`sitemap.xml`), and WhatsApp sharing links.
   - **Archived:** Hidden from public pages without deleting historical records.
5. **Product Images:** Upload images or choose from the Media Library, mark one **Primary** cover image, reorder images, and optionally link an image to a specific color variant so picking that color on the storefront switches directly to its matching photo.

### Color Variants & Inventory (`/admin/products/[id]` & `/admin/inventory`)
- Each product uses **one exclusive inventory mode** so stock numbers never conflict:
  - **Product-Level Inventory:** One stock count and low-stock threshold for the whole bag (when the product has no active color variants).
  - **Variant-Level Inventory:** Separate stock count, threshold, swatch color hex, bilingual color name, and SKU for each active color variant.
- From `/admin/inventory`, use `-` / `+` buttons or direct stock inputs to update quantities quickly.
- Stock updates automatically transition availability between **In Stock**, **Low Stock**, and **Out of Stock**—except items marked **Made to Order**, which stay **Made to Order** regardless of stock count.

### Collections (`/admin/collections`)
- Create and edit collections with bilingual EN/AR names and descriptions, sort order, **Cover** image, and wide **Banner** image.
- Toggle **Visibility** to show or hide a collection publicly, assign and order products within it, or archive/restore collections safely.
- If zero visible collections exist, collection links in the storefront navigation and `/collections` in `sitemap.xml` are automatically hidden.

---

## 3. Media Library (`/admin/media`)

- **Upload Limits:** Accepts **JPEG, PNG, WebP, and AVIF** files up to **20 MB** per image. Storefront delivery is automatically optimized via ImageKit.
- **Search, Filter & Sort:** Filter by **Usage** (`In Use` / `Unused`) or **Format**, search by filename/alt text, and sort by newest, oldest, most referenced, largest, or filename.
- **Safe Delete Protection:** Images currently linked to any product, collection cover/banner, logo, favicon, OG share image, homepage hero, or Instagram gallery cannot be deleted until you remove those references first.

---

## 4. Store Settings, Editorial Content & SEO (`/admin/settings`)

The Settings workspace has 5 tabs (remember to click **Save Settings** after making changes):

1. **Identity & Contact:**
   - Bilingual store **Brand Name** and **Descriptions**.
   - **Contact Email**, **Location (EN/AR)**, **WhatsApp Number** (powers product **Inquire via WhatsApp** links and the footer), plus **Instagram**, **TikTok**, and **Facebook** URLs.
2. **Homepage & Editorial:**
   - **Announcement Bar** bilingual text and visibility toggle.
   - **Hero Section** title, description, CTA button text, destination link, and hero image.
   - Section visibility toggles (**Featured Collections**, **Categories**, **Best Sellers**, **New Arrivals**, **Brand Story**, **Craftsmanship**, **Instagram Gallery**).
   - Bilingual **Brand Story**, **Craftsmanship**, **About** page copy, and **Instagram Gallery** image URLs.
3. **Branding & Media:**
   - Select or upload your global **Store Logo**, **Favicon** (recommended to eliminate browser `/favicon.ico` 404s), and default **Social Share (OG) Image**.
4. **SEO & Metadata:**
   - Global EN/AR SEO fallback title/description plus page-specific overrides for **Home**, **Products**, **Collections**, **About**, and **Contact**.
   - Product and collection detail pages automatically generate bilingual metadata, canonical URLs, `hreflang` tags, and structured data (`JSON-LD`) from your published catalog.
5. **Language & Preferences:**
   - Set **Default Language** (`en` or `ar`, used for `x-default` SEO alternates) and **Display Currency** (`EGP` by default).

---

## 5. Current System Limitations & When Developer Help Is Needed

### Current Feature & Free-Tier Boundaries
- **Catalog Showcase + WhatsApp Inquiry:** There is no shopping cart, online checkout, or payment gateway integration.
- **Admin Console Language:** The admin panel is English-only; only customer-facing storefront pages are bilingual EN/AR.
- **No Built-In CSV Export:** Product/inventory export to CSV is not built into the admin UI; use database backups via Wrangler (see [D1_BACKUP_AND_RESTORE.md](./D1_BACKUP_AND_RESTORE.md)).
- **Free-Tier Quotas:**
  - **ImageKit Forever Free:** **3 GB** storage and **20 GB/month** bandwidth. If 20 GB is exceeded mid-month, ImageKit stops serving images until the next monthly reset or plan upgrade.
  - **Cloudflare Free Plan:** **100,000 Worker requests/day**, **10 ms active CPU per request**, **3 MiB compressed Worker bundle**, and **5,000,000 D1 rows read/day**.

### Tasks Requiring Developer Assistance Before/After Launch
1. **Cloudflare Production Provisioning:** Creating the remote D1 database, updating `database_id` in `wrangler.jsonc`, applying migrations remotely, and deploying to `workers.dev` or a custom domain.
2. **Production Secrets & Admin Accounts:** Setting `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, and `IMAGEKIT_*` secrets in Cloudflare Workers, and creating or resetting administrator login credentials securely (no self-serve admin password reset UI exists in `/admin/login`).
3. **Pre-Launch Checks:** Verifying ImageKit Forever Free commercial-use eligibility against ImageKit's Terms of Service, replacing demo products/collections/placeholder copy with real client catalog data, and verifying `POST /api/auth/sign-in/email` runs within Cloudflare Workers Free CPU limits on the live deployed Worker.
4. **Scheduled / Remote Database Backups:** Running `wrangler d1 export --remote` and test restores per [D1_BACKUP_AND_RESTORE.md](./D1_BACKUP_AND_RESTORE.md).
