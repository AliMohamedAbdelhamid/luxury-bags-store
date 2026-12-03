export type StorefrontImageVariant = "thumb" | "main" | "zoom";

const IMAGEKIT_HOST_SUFFIX = "ik.imagekit.io";
/** ImageKit free-plan transformation ceiling is 25 MP; target slightly below to ensure reliable delivery. */
const SAFE_TRANSFORM_MAX_PIXELS = 24_000_000;
const MAIN_MAX_WIDTH = 1200;
const THUMB_MAX_WIDTH = 280;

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
 * Generates client-safe storefront ImageKit URLs:
 * - `thumb` / `main`: optimized compressed widths for fast gallery rendering
 * - `zoom`: original-dimension high-resolution transform (requested only when Lightbox opens)
 * Non-ImageKit or relative assets (e.g. `/placeholders/*.svg`) are returned unchanged.
 */
export function buildStorefrontGalleryImageUrl(
  media: { url: string; width: number | null; height: number | null },
  variant: StorefrontImageVariant,
): string {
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
  if (variant === "thumb") {
    const targetW =
      media.width && media.width > 0
        ? Math.min(THUMB_MAX_WIDTH, media.width)
        : THUMB_MAX_WIDTH;
    trValue = `w-${targetW},q-75,f-auto`;
  } else if (variant === "main") {
    const targetW =
      media.width && media.width > 0
        ? Math.min(MAIN_MAX_WIDTH, media.width)
        : MAIN_MAX_WIDTH;
    trValue = `w-${targetW},q-82,f-auto`;
  } else {
    trValue = buildZoomTransformParams(media.width, media.height);
  }

  parsed.searchParams.set("tr", trValue);
  return parsed.toString();
}
