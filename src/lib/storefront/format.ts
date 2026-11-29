import type { Locale } from "./i18n";

export type ProductSortKey = "featured" | "newest" | "price_asc" | "price_desc";

export function parseProductSortKey(raw: string | undefined | null): ProductSortKey {
  if (raw === "newest" || raw === "price_asc" || raw === "price_desc") {
    return raw;
  }
  return "featured";
}

export function formatPrice(amount: number, currency: string, locale: Locale): string {
  const safeCurrency = currency.trim().toUpperCase() || "EGP";
  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", {
      style: "currency",
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")} ${safeCurrency}`;
  }
}

export interface SortableProduct {
  sortOrder: number;
  priceAmount: number;
  publishedAt: Date | null;
  createdAt: Date;
}

export function sortProducts<T extends SortableProduct>(
  items: readonly T[],
  sortKey: ProductSortKey,
): T[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sortKey === "price_asc") {
      return a.priceAmount - b.priceAmount || a.sortOrder - b.sortOrder;
    }
    if (sortKey === "price_desc") {
      return b.priceAmount - a.priceAmount || a.sortOrder - b.sortOrder;
    }
    if (sortKey === "newest") {
      const timeA = (a.publishedAt ?? a.createdAt).getTime();
      const timeB = (b.publishedAt ?? b.createdAt).getTime();
      return timeB - timeA || a.sortOrder - b.sortOrder;
    }
    return a.sortOrder - b.sortOrder;
  });
  return copy;
}

const CATEGORY_LABELS: Record<string, { en: string; ar: string }> = {
  crossbody: { en: "Crossbody Bags", ar: "حقائب كروس بودي" },
  tote: { en: "Structured Totes", ar: "حقائب توت" },
  totes: { en: "Structured Totes", ar: "حقائب توت" },
  shoulder: { en: "Shoulder Bags", ar: "حقائب كتف" },
  "shoulder bags": { en: "Shoulder Bags", ar: "حقائب كتف" },
  "top handle": { en: "Top Handle", ar: "حقائب بمقبض علوي" },
  mini: { en: "Mini & Evening", ar: "حقائب صغيرة ومسائية" },
  clutch: { en: "Clutches", ar: "حقائب كلاتش" },
  clutches: { en: "Clutches", ar: "حقائب كلاتش" },
};

export function formatCategoryLabel(raw: string, locale: Locale): string {
  const mapped = CATEGORY_LABELS[raw.trim().toLowerCase()];
  if (mapped) {
    return locale === "ar" ? mapped.ar : mapped.en;
  }
  return raw;
}

