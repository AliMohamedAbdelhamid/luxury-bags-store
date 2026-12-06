import { localizePath, type Locale } from "./i18n";

const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

/**
 * Validates an external HTTP(S) URL for storefront social links, contact CTAs, or external hero targets.
 * Returns null for empty, relative, javascript:, data:, or malformed values.
 */
export function sanitizeExternalHttpUrl(
  raw: string | null | undefined,
): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_PATTERN.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !parsed.hostname ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates an image URL sourced from site settings (either a safe root-relative asset path or HTTPS/HTTP URL).
 */
export function sanitizeStorefrontMediaSrc(
  raw: string | null | undefined,
): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_PATTERN.test(trimmed)) {
    return null;
  }

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\")) {
      return null;
    }
    return trimmed;
  }

  return sanitizeExternalHttpUrl(trimmed);
}

export interface ResolvedHeroCtaTarget {
  href: string;
  isExternal: boolean;
}

/**
 * Resolves the homepage Hero CTA destination while preventing malformed URLs or broken `/ar/https://...` prefixes.
 */
export function resolveHeroCtaTarget(
  rawHref: string | null | undefined,
  locale: Locale,
): ResolvedHeroCtaTarget {
  const fallbackHref = localizePath("/products", locale);
  if (!rawHref) {
    return { href: fallbackHref, isExternal: false };
  }

  const trimmed = rawHref.trim();
  if (!trimmed || CONTROL_CHAR_PATTERN.test(trimmed)) {
    return { href: fallbackHref, isExternal: false };
  }

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\")) {
      return { href: fallbackHref, isExternal: false };
    }
    return { href: localizePath(trimmed, locale), isExternal: false };
  }

  const externalUrl = sanitizeExternalHttpUrl(trimmed);
  if (externalUrl) {
    return { href: externalUrl, isExternal: true };
  }

  return { href: fallbackHref, isExternal: false };
}
