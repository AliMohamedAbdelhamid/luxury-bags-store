import { describe, expect, it } from "vitest";
import {
  ADMIN_MAX_UPLOAD_BYTES,
  ADMIN_MAX_UPLOAD_MB,
  MAX_IMAGE_SIZE_BYTES,
  MediaStorageError,
  validateImageInput,
} from "@/lib/media/storage";
import {
  buildStorefrontGalleryImageUrl,
  isImageKitUrl,
} from "@/lib/storefront/media-url";

describe("Storefront image URL transforms for gallery vs high-res Lightbox zoom", () => {
  const baseMedia = {
    url: "https://ik.imagekit.io/demo-store/products/atelier-bag.jpg",
    width: 3200,
    height: 4000,
  };

  it("identifies valid ImageKit CDN URLs and rejects relative or untrusted URLs", () => {
    expect(isImageKitUrl(baseMedia.url)).toBe(true);
    expect(isImageKitUrl("/placeholders/bag-espresso.svg")).toBe(false);
    expect(isImageKitUrl("https://evil-ik.imagekit.io.attacker.com/bag.jpg")).toBe(false);
  });

  it("uses optimized width transforms for normal gallery views and original dimensions for Lightbox zoom", () => {
    const thumbUrl = buildStorefrontGalleryImageUrl(baseMedia, "thumb");
    const mainUrl = buildStorefrontGalleryImageUrl(baseMedia, "main");
    const zoomUrl = buildStorefrontGalleryImageUrl(baseMedia, "zoom");

    expect(thumbUrl).toBe(
      "https://ik.imagekit.io/demo-store/products/atelier-bag.jpg?tr=w-280%2Cq-75%2Cf-auto",
    );
    expect(mainUrl).toBe(
      "https://ik.imagekit.io/demo-store/products/atelier-bag.jpg?tr=w-1200%2Cq-82%2Cf-auto",
    );
    expect(zoomUrl).toBe(
      "https://ik.imagekit.io/demo-store/products/atelier-bag.jpg?tr=w-3200%2Ch-4000%2Cc-at_max%2Cq-92%2Cf-auto",
    );
    expect(mainUrl).not.toEqual(zoomUrl);
  });

  it("never upscales small images, bounds >24MP transforms safely, and leaves local SVGs untouched", () => {
    const smallMedia = {
      url: "https://ik.imagekit.io/demo-store/products/small.png",
      width: 600,
      height: 800,
    };
    expect(buildStorefrontGalleryImageUrl(smallMedia, "main")).toContain("w-600");

    const hugeMedia = {
      url: "https://ik.imagekit.io/demo-store/products/ultra.jpg",
      width: 8000,
      height: 10000,
    };
    const boundedZoom = buildStorefrontGalleryImageUrl(hugeMedia, "zoom");
    const tr = new URL(boundedZoom).searchParams.get("tr") ?? "";
    const wMatch = /w-(\d+)/.exec(tr);
    const hMatch = /h-(\d+)/.exec(tr);
    expect(wMatch && hMatch).toBeTruthy();
    expect(Number(wMatch?.[1]) * Number(hMatch?.[1])).toBeLessThanOrEqual(24_000_000);

    expect(
      buildStorefrontGalleryImageUrl(
        { url: "/placeholders/bag-espresso.svg", width: 900, height: 1125 },
        "zoom",
      ),
    ).toBe("/placeholders/bag-espresso.svg");
  });
});

describe("20 MB upload validation limits", () => {
  it("sets ADMIN_MAX_UPLOAD_BYTES to 20 MB cleanly within ImageKit 25 MB limit", () => {
    expect(ADMIN_MAX_UPLOAD_MB).toBe(20);
    expect(ADMIN_MAX_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
    expect(ADMIN_MAX_UPLOAD_BYTES).toBeLessThanOrEqual(MAX_IMAGE_SIZE_BYTES);
  });

  it("allows 15 MB image Blob and rejects files over 20 MB", () => {
    const fifteenMb = new Blob([new Uint8Array(15 * 1024 * 1024)], {
      type: "image/jpeg",
    });
    const accepted = validateImageInput(
      {
        file: fifteenMb,
        fileName: "editorial-15mb.jpg",
        mimeType: "image/jpeg",
        sizeBytes: fifteenMb.size,
      },
      ADMIN_MAX_UPLOAD_BYTES,
    );
    expect(accepted.actualSizeBytes).toBe(15 * 1024 * 1024);

    const overTwentyMb = new Blob([new Uint8Array(ADMIN_MAX_UPLOAD_BYTES + 1)], {
      type: "image/jpeg",
    });
    expect(() =>
      validateImageInput(
        {
          file: overTwentyMb,
          fileName: "oversized-21mb.jpg",
          mimeType: "image/jpeg",
        },
        ADMIN_MAX_UPLOAD_BYTES,
      ),
    ).toThrow(MediaStorageError);
  });
});
