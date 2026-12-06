export type StorefrontImageVariant = "thumb" | "main" | "zoom";

export type StorefrontImagePreset =
  | StorefrontImageVariant
  | "card"
  | "hero"
  | "banner"
  | "gallery"
  | "logo";

const IMAGEKIT_HOST_SUFFIX = "ik.imagekit.io";
/** ImageKit free-plan transformation ceiling is 25 MP; target slightly below to ensure reliable delivery. */
const SAFE_TRANSFORM_MAX_PIXELS = 24_000_000;

const WIDTH_QUALITY_PRESETS: Record<
  Exclude<StorefrontImagePreset, "zoom">,
  { maxWidth: number; quality: number }
> = {
  thumb: { maxWidth: 280, quality: 75 },
  logo: { maxWidth: 320, quality: 85 },
  gallery: { maxWidth: 640, quality: 80 },
  card: { maxWidth: 720, quality: 80 },
  main: { maxWidth: 1200, quality: 82 },
  hero: { maxWidth: 1440, quality: 84 },
  banner: { maxWidth: 1600, quality: 82 },
};

export function isImageKitUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      (parsed.hostname === IMAGEKIT_HOST_SUFFIX ||
        parsed.hostname.endsWith(`.${IMAGEKIT_HOST_SUFFIX}`))
    );
  } catch {
    return false;
  }
}

function buildZoomTransformParams(
  width: number | null,
  height: number | null,
): string {
  if (width && height && width > 0 && height > 0) {
    const pixels = width * height;
    if (pixels <= SAFE_TRANSFORM_MAX_PIXELS) {
      return `w-${width},h-${height},c-at_max,q-92,f-auto`;
    }
    const scale = Math.sqrt(SAFE_TRANSFORM_MAX_PIXELS / pixels);
    const boundedW = Math.max(1, Math.floor(width * scale));
    const boundedH = Math.max(1, Math.floor(height * scale));
    return `w-${boundedW},h-${boundedH},c-at_max,q-92,f-auto`;
  }
  return "q-92,f-auto";
}

/**
 * Generates responsive ImageKit URLs with `f-auto` modern format negotiation
 * and preset-bounded widths/quality without modifying stored originals.
 * Non-ImageKit URLs (e.g. `/placeholders/*.svg`, external gallery URLs) are returned unchanged.
 */
export function buildStorefrontImageUrl(
  input:
    | string
    | { url: string; width?: number | null; height?: number | null },
  preset: StorefrontImagePreset,
): string {
  const media =
    typeof input === "string"
      ? { url: input, width: null, height: null }
      : {
          url: input.url,
          width: input.width ?? null,
          height: input.height ?? null,
        };

  const trimmed = media.url.trim();
  if (!trimmed || !isImageKitUrl(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }

  let trValue: string;
  if (preset === "zoom") {
    trValue = buildZoomTransformParams(media.width, media.height);
  } else {
    const config = WIDTH_QUALITY_PRESETS[preset];
    const targetW =
      media.width && media.width > 0
        ? Math.min(config.maxWidth, media.width)
        : config.maxWidth;
    trValue = `w-${targetW},q-${config.quality},f-auto`;
  }

  parsed.searchParams.set("tr", trValue);
  return parsed.toString();
}

/**
 * Generates client-safe storefront gallery ImageKit URLs:
 * - `thumb` / `main`: optimized compressed widths for fast gallery rendering
 * - `zoom`: original-dimension high-resolution transform (requested only when Lightbox opens)
 * Non-ImageKit or relative assets (e.g. `/placeholders/*.svg`) are returned unchanged.
 */
export function buildStorefrontGalleryImageUrl(
  media: { url: string; width: number | null; height: number | null },
  variant: StorefrontImageVariant,
): string {
  return buildStorefrontImageUrl(media, variant);
}
