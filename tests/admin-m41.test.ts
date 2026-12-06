import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminOverviewContent } from "@/features/admin/AdminOverviewView";
import type { AdminOverviewData } from "@/lib/admin/overview";
import {
  resolveAdminAccess,
  sanitizeAdminNextPath,
} from "@/lib/auth/admin-access";
import type { AdminSessionResult } from "@/lib/auth/session";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

function makeSession(role: string): NonNullable<AdminSessionResult> {
  const now = new Date("2026-11-29T10:00:00Z");
  return {
    user: {
      id: "user-1",
      email: "admin@test.local",
      name: "Store Admin",
      emailVerified: true,
      image: null,
      createdAt: now,
      updatedAt: now,
      role,
    },
    session: {
      id: "sess-1",
      userId: "user-1",
      token: "tok-1",
      expiresAt: new Date("2026-12-06T10:00:00Z"),
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
    },
  } as NonNullable<AdminSessionResult>;
}

describe("M4.1 admin authorization and redirect guards", () => {
  it("resolves unauthenticated, forbidden non-admin, and authorized admin sessions", () => {
    expect(resolveAdminAccess(null)).toEqual({ status: "unauthenticated" });
    expect(resolveAdminAccess(undefined)).toEqual({ status: "unauthenticated" });

    const nonAdmin = makeSession("user");
    const forbiddenResult = resolveAdminAccess(nonAdmin);
    expect(forbiddenResult.status).toBe("forbidden");

    const admin = makeSession("admin");
    const authorizedResult = resolveAdminAccess(admin);
    expect(authorizedResult.status).toBe("authorized");
  });

  it("sanitizes next paths strictly to internal /admin targets", () => {
    expect(sanitizeAdminNextPath(undefined)).toBe("/admin");
    expect(sanitizeAdminNextPath("")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin/")).toBe("/admin/");
    expect(sanitizeAdminNextPath("/admin/products")).toBe("/admin/products");
    expect(sanitizeAdminNextPath("/admin/products?status=draft&page=2")).toBe(
      "/admin/products?status=draft&page=2",
    );

    expect(sanitizeAdminNextPath("/admin-foo")).toBe("/admin");
    expect(sanitizeAdminNextPath("/products")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin/login")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin/login?next=/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("https://evil.example/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("//evil.example/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("///evil.example/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin\\evil")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin/%5cevil")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin/%5Cevil")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin\r\nLocation: https://evil.example")).toBe(
      "/admin",
    );
    expect(sanitizeAdminNextPath("/admin\nfoo")).toBe("/admin");
  });
});

describe("M4.1 admin login, shell, and overview rendering", () => {
  it("renders AdminLoginForm without signup links or hardcoded credentials", () => {
    const html = renderToStaticMarkup(
      createElement(AdminLoginForm, {
        nextPath: "/admin",
        initialError: "Administrator privileges are required.",
      }),
    );

    expect(html).toContain('type="email"');
    expect(html).toContain('type="password"');
    expect(html).toContain("Sign In");
    expect(html).toContain("Administrator privileges are required.");
    expect(html).not.toContain("sign-up");
    expect(html).not.toContain("Register");
  });

  it("renders AdminShell with active Overview, all enabled admin destinations, user metadata, and Sign Out", () => {
    const html = renderToStaticMarkup(
      createElement(
        AdminShell,
        {
          adminName: "Owner Admin",
          adminEmail: "owner@example.com",
        },
        createElement("div", null, "Overview body"),
      ),
    );

    expect(html).toContain('href="/admin"');
    expect(html).toContain('data-active="true"');
    expect(html).toContain('href="/admin/settings"');
    expect(html).toContain('type="button"');
    expect(html).toContain("Products");
    expect(html).toContain("Collections");
    expect(html).toContain("Inventory");
    expect(html).toContain("Media");
    expect(html).toContain("Settings");
    expect(html).toContain("Owner Admin");
    expect(html).toContain("owner@example.com");
    expect(html).toContain("Sign Out");
  });

  it("renders honest empty states when D1 catalog tables have zero records", () => {
    const emptyData: AdminOverviewData = {
      currency: "EGP",
      counts: {
        totalProducts: 0,
        publishedProducts: 0,
        draftProducts: 0,
        archivedProducts: 0,
        totalCollections: 0,
        visibleCollections: 0,
        lowStockVariantsCount: 0,
      },
      lowStockVariants: [],
      recentProducts: [],
    };

    const html = renderToStaticMarkup(
      createElement(AdminOverviewContent, { data: emptyData }),
    );

    expect(html).toContain("Dashboard Overview");
    expect(html).toContain("0 draft · 0 archived");
    expect(html).toContain(
      "No active low-stock or out-of-stock variants currently flagged in D1.",
    );
    expect(html).toContain("No products exist in the database yet.");
  });

  it("renders populated counts, low-stock variant rows, and recent product updates accurately", () => {
    const populatedData: AdminOverviewData = {
      currency: "EGP",
      counts: {
        totalProducts: 6,
        publishedProducts: 4,
        draftProducts: 1,
        archivedProducts: 1,
        totalCollections: 3,
        visibleCollections: 2,
        lowStockVariantsCount: 1,
      },
      lowStockVariants: [
        {
          variantId: "v-1",
          productId: "p-1",
          productSlug: "tote-01",
          productNameEn: "Atelier Tote",
          productStatus: "published",
          colorNameEn: "Espresso",
          colorHex: "#24201E",
          sku: "AT-01-ESP",
          stockQuantity: 1,
          lowStockThreshold: 2,
          availability: "low_stock",
        },
      ],
      recentProducts: [
        {
          id: "p-1",
          slug: "tote-01",
          nameEn: "Atelier Tote",
          status: "published",
          availability: "in_stock",
          priceAmount: 4800,
          updatedAt: new Date("2026-11-29T00:00:00Z"),
        },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(AdminOverviewContent, { data: populatedData }),
    );

    expect(html).toContain("1 draft · 1 archived");
    expect(html).toContain("3 total in database");
    expect(html).toContain("Atelier Tote");
    expect(html).toContain("AT-01-ESP");
    expect(html).toContain("Espresso");
    expect(html).toContain("4,800");
  });
});
