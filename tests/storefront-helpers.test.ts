import { describe, expect, it } from "vitest";
import {
  formatPrice,
  parseProductSortKey,
  sortProducts,
} from "@/lib/storefront/format";
import {
  getDictionary,
  getDirection,
  getLocaleFromPathname,
  localizePath,
  pickLocalized,
  stripLocalePrefix,
} from "@/lib/storefront/i18n";
import {
  buildWhatsAppInquiry,
  normalizeWhatsAppDigits,
} from "@/lib/storefront/whatsapp";

describe("storefront i18n helpers", () => {
  it("resolves direction and pathname locale correctly", () => {
    expect(getDirection("en")).toBe("ltr");
    expect(getDirection("ar")).toBe("rtl");

    expect(getLocaleFromPathname("/")).toBe("en");
    expect(getLocaleFromPathname("/products")).toBe("en");
    expect(getLocaleFromPathname("/collections/signature")).toBe("en");

    expect(getLocaleFromPathname("/ar")).toBe("ar");
    expect(getLocaleFromPathname("/ar/")).toBe("ar");
    expect(getLocaleFromPathname("/ar/products")).toBe("ar");
    expect(getLocaleFromPathname("/archive")).toBe("en");
  });

  it("switches paths cleanly between unprefixed EN and /ar/ AR while preserving query strings", () => {
    expect(stripLocalePrefix("/ar")).toBe("/");
    expect(stripLocalePrefix("/ar/products")).toBe("/products");
    expect(stripLocalePrefix("/products")).toBe("/products");

    expect(localizePath("/", "ar")).toBe("/ar");
    expect(localizePath("/ar", "en")).toBe("/");
    expect(localizePath("/products?sort=price_asc&category=tote", "ar")).toBe(
      "/ar/products?sort=price_asc&category=tote",
    );
    expect(localizePath("/ar/collections/evening?sort=newest", "en")).toBe(
      "/collections/evening?sort=newest",
    );
  });

  it("picks localized database text with graceful fallback", () => {
    expect(pickLocalized("en", "Structured Tote", "حقيبة توت")).toBe(
      "Structured Tote",
    );
    expect(pickLocalized("ar", "Structured Tote", "حقيبة توت")).toBe(
      "حقيبة توت",
    );
    expect(pickLocalized("ar", "Structured Tote", "   ")).toBe(
      "Structured Tote",
    );
    expect(pickLocalized("en", null, "حقيبة توت")).toBe("حقيبة توت");
    expect(pickLocalized("en", null, null)).toBe("");
  });

  it("provides complete EN and AR dictionaries", () => {
    const en = getDictionary("en");
    const ar = getDictionary("ar");

    expect(en.nav.switchLanguageText).toBe("العربية");
    expect(ar.nav.switchLanguageText).toBe("EN");
    expect(en.products.availability.made_to_order).toBe("Made to Order");
    expect(ar.products.availability.made_to_order.length).toBeGreaterThan(0);
  });
});

describe("storefront formatting and sorting helpers", () => {
  it("parses sort keys safely and sorts collections consistently", () => {
    expect(parseProductSortKey(undefined)).toBe("featured");
    expect(parseProductSortKey("invalid")).toBe("featured");
    expect(parseProductSortKey("price_asc")).toBe("price_asc");
    expect(parseProductSortKey("price_desc")).toBe("price_desc");
    expect(parseProductSortKey("newest")).toBe("newest");

    const items = [
      {
        id: "a",
        sortOrder: 2,
        priceAmount: 9000,
        publishedAt: new Date("2026-10-01T00:00:00Z"),
        createdAt: new Date("2026-10-01T00:00:00Z"),
      },
      {
        id: "b",
        sortOrder: 1,
        priceAmount: 14500,
        publishedAt: new Date("2026-11-15T00:00:00Z"),
        createdAt: new Date("2026-11-15T00:00:00Z"),
      },
      {
        id: "c",
        sortOrder: 3,
        priceAmount: 6500,
        publishedAt: new Date("2026-11-01T00:00:00Z"),
        createdAt: new Date("2026-11-01T00:00:00Z"),
      },
    ];

    expect(sortProducts(items, "featured").map((i) => i.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
    expect(sortProducts(items, "price_asc").map((i) => i.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(sortProducts(items, "price_desc").map((i) => i.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
    expect(sortProducts(items, "newest").map((i) => i.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("formats currency values in EN and AR", () => {
    const enFormatted = formatPrice(12500, "EGP", "en");
    const arFormatted = formatPrice(12500, "EGP", "ar");

    expect(enFormatted).toContain("12,500");
    expect(arFormatted.length).toBeGreaterThan(0);
  });
});

describe("WhatsApp inquiry builder", () => {
  it("reports unconfigured state when phone number is missing or invalid", () => {
    expect(normalizeWhatsAppDigits(null)).toBeNull();
    expect(normalizeWhatsAppDigits("123")).toBeNull();

    const unconfigured = buildWhatsAppInquiry({
      phoneNumber: null,
      productName: "Al-Qasr Structured Tote",
      productUrl: "https://example.com/products/al-qasr-tote",
      variantName: "Espresso",
      sku: "ML-TOTE-01",
      locale: "en",
    });

    expect(unconfigured.configured).toBe(false);
    expect(unconfigured.href).toBeNull();
    expect(unconfigured.message).toContain("Al-Qasr Structured Tote");
    expect(unconfigured.message).toContain("ML-TOTE-01");
  });

  it("builds valid wa.me inquiry links containing product, variant, SKU, and URL in EN & AR", () => {
    const enResult = buildWhatsAppInquiry({
      phoneNumber: "+20 100-555-0199",
      productName: "Nile Shoulder Bag",
      productUrl: "https://example.com/products/nile-shoulder-bag",
      variantName: "Deep Burgundy",
      sku: "ML-SHD-02-BG",
      locale: "en",
    });

    expect(enResult.configured).toBe(true);
    expect(enResult.href).toMatch(/^https:\/\/wa\.me\/201005550199\?text=/);
    const decodedEn = decodeURIComponent(
      (enResult.href ?? "").split("?text=")[1] ?? "",
    );
    expect(decodedEn).toContain("Nile Shoulder Bag");
    expect(decodedEn).toContain("Deep Burgundy");
    expect(decodedEn).toContain("ML-SHD-02-BG");
    expect(decodedEn).toContain(
      "https://example.com/products/nile-shoulder-bag",
    );

    const arResult = buildWhatsAppInquiry({
      phoneNumber: "+201005550199",
      productName: "حقيبة كتف النيل",
      productUrl: "https://example.com/ar/products/nile-shoulder-bag",
      variantName: "عنابي عميق",
      sku: "ML-SHD-02-BG",
      locale: "ar",
    });

    expect(arResult.configured).toBe(true);
    const decodedAr = decodeURIComponent(
      (arResult.href ?? "").split("?text=")[1] ?? "",
    );
    expect(decodedAr).toContain("حقيبة كتف النيل");
    expect(decodedAr).toContain("عنابي عميق");
    expect(decodedAr).toContain("ML-SHD-02-BG");
    expect(decodedAr).toContain(
      "https://example.com/ar/products/nile-shoulder-bag",
    );
  });
});
