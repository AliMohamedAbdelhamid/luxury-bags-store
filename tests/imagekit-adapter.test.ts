import { describe, expect, it, vi } from "vitest";
import {
  ImageKitMediaAdapter,
  createImageKitConfigFromEnv,
} from "@/lib/media/imagekit-adapter";
import {
  MAX_IMAGE_SIZE_BYTES,
  MediaStorageError,
  type MediaStorageProvider,
  type StoredImage,
} from "@/lib/media/storage";

const TEST_CONFIG = {
  urlEndpoint: "https://ik.imagekit.io/demo-store/",
  privateKey: "private_test_secret_value",
  defaultFolder: "/luxury-bags-store/test",
};

describe("MediaStorageProvider interface independence", () => {
  it("allows non-ImageKit provider implementations and identifiers without type coupling", async () => {
    const customProvider: MediaStorageProvider = {
      async uploadImage(input): Promise<StoredImage> {
        return {
          fileId: "custom_1",
          url: `https://cdn.example.com/${input.fileName}`,
          filePath: `/${input.fileName}`,
          name: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.file instanceof Blob ? input.file.size : input.file.byteLength,
          provider: "custom-cdn",
        };
      },
      async deleteImage() {},
      getImageUrl(filePath) {
        return `https://cdn.example.com${filePath}`;
      },
    };

    const uploaded = await customProvider.uploadImage({
      file: new Uint8Array([1, 2, 3]),
      fileName: "sample.webp",
      mimeType: "image/webp",
    });

    expect(uploaded.provider).toBe("custom-cdn");
    expect(customProvider.getImageUrl("/sample.webp")).toBe("https://cdn.example.com/sample.webp");
  });
});

describe("createImageKitConfigFromEnv", () => {
  it("reads required environment variables", () => {
    const config = createImageKitConfigFromEnv({
      IMAGEKIT_URL_ENDPOINT: "https://ik.imagekit.io/demo-store",
      IMAGEKIT_PRIVATE_KEY: "private_test_secret_value",
      IMAGEKIT_PUBLIC_KEY: "public_test_key",
      IMAGEKIT_UPLOAD_FOLDER: "/catalog",
    });

    expect(config).toEqual({
      urlEndpoint: "https://ik.imagekit.io/demo-store",
      privateKey: "private_test_secret_value",
      publicKey: "public_test_key",
      defaultFolder: "/catalog",
    });
  });

  it("throws CONFIG_ERROR without exposing secrets when required keys are missing", () => {
    expect(() => createImageKitConfigFromEnv({})).toThrowError(MediaStorageError);
  });
});

describe("ImageKitMediaAdapter", () => {
  it("validates MIME type and rejects empty or oversized actual payloads before upload", async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const adapter = new ImageKitMediaAdapter({
      ...TEST_CONFIG,
      maxUploadBytes: 1024,
      fetchFn: fetchSpy,
    });

    await expect(
      adapter.uploadImage({
        file: new Uint8Array([1, 2, 3]),
        fileName: "document.pdf",
        mimeType: "application/pdf",
        sizeBytes: 3,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });

    await expect(
      adapter.uploadImage({
        file: new Uint8Array(0),
        fileName: "empty.webp",
        mimeType: "image/webp",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });

    // Oversized Uint8Array with misleading small declared sizeBytes
    await expect(
      adapter.uploadImage({
        file: new Uint8Array(2048),
        fileName: "oversized-bytes.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 100,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });

    // Oversized Blob exceeding default 25 MB limit with misleading declared sizeBytes
    const fullAdapter = new ImageKitMediaAdapter({ ...TEST_CONFIG, fetchFn: fetchSpy });
    const oversizedBlob = new Blob([new Uint8Array(MAX_IMAGE_SIZE_BYTES + 1)], {
      type: "image/jpeg",
    });
    await expect(
      fullAdapter.uploadImage({
        file: oversizedBlob,
        fileName: "oversized-blob.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 128,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects mismatched declared sizeBytes vs actual payload byte length before upload", async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const adapter = new ImageKitMediaAdapter({ ...TEST_CONFIG, fetchFn: fetchSpy });

    await expect(
      adapter.uploadImage({
        file: new Uint8Array([1, 2, 3, 4]),
        fileName: "mismatch.webp",
        mimeType: "image/webp",
        sizeBytes: 99,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });

    await expect(
      adapter.uploadImage({
        file: new Blob([new Uint8Array([1, 2, 3, 4, 5])], { type: "image/png" }),
        fileName: "blob-mismatch.png",
        mimeType: "image/png",
        sizeBytes: 2,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uploads an image using ImageKit REST Basic auth and maps StoredImage", async () => {
    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          fileId: "ik_file_123",
          name: "tote-bag_abc.webp",
          url: "https://ik.imagekit.io/demo-store/luxury-bags-store/test/tote-bag_abc.webp",
          filePath: "/luxury-bags-store/test/tote-bag_abc.webp",
          size: 2048,
          width: 1200,
          height: 1500,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const adapter = new ImageKitMediaAdapter({ ...TEST_CONFIG, fetchFn: fetchSpy });
    const result = await adapter.uploadImage({
      file: new Uint8Array([1, 2, 3, 4]),
      fileName: "tote bag.webp",
      mimeType: "image/webp",
      tags: ["milestone-1"],
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://upload.imagekit.io/api/v1/files/upload");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      `Basic ${btoa("private_test_secret_value:")}`,
    );
    expect(init?.body).toBeInstanceOf(FormData);

    expect(result).toEqual({
      fileId: "ik_file_123",
      name: "tote-bag_abc.webp",
      url: "https://ik.imagekit.io/demo-store/luxury-bags-store/test/tote-bag_abc.webp",
      filePath: "/luxury-bags-store/test/tote-bag_abc.webp",
      mimeType: "image/webp",
      sizeBytes: 2048,
      width: 1200,
      height: 1500,
      provider: "imagekit",
    });
  });

  it("handles upload failure safely without leaking the private API key", async () => {
    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ message: "Unauthorized request" }), { status: 401 }),
    );

    const adapter = new ImageKitMediaAdapter({ ...TEST_CONFIG, fetchFn: fetchSpy });

    try {
      await adapter.uploadImage({
        file: new Uint8Array([1, 2, 3]),
        fileName: "bag.jpg",
        mimeType: "image/jpeg",
      });
      expect.unreachable("Expected uploadImage to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(MediaStorageError);
      const mediaError = error as MediaStorageError;
      expect(mediaError.code).toBe("UPLOAD_FAILED");
      expect(mediaError.message).not.toContain(TEST_CONFIG.privateKey);
    }
  });

  it("deletes an image by fileId and rejects invalid fileIds", async () => {
    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response("Not Found", { status: 404 }));

    const adapter = new ImageKitMediaAdapter({ ...TEST_CONFIG, fetchFn: fetchSpy });

    await expect(adapter.deleteImage("../bad")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      statusCode: 400,
    });

    await adapter.deleteImage("ik_file_123");
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      "https://api.imagekit.io/v1/files/ik_file_123",
      expect.objectContaining({ method: "DELETE" }),
    );

    await expect(adapter.deleteImage("ik_missing")).rejects.toMatchObject({
      code: "DELETE_FAILED",
      statusCode: 404,
    });
  });

  it("accepts valid configured-account URLs/paths and transforms", () => {
    const adapter = new ImageKitMediaAdapter(TEST_CONFIG);

    expect(adapter.getImageUrl("/products/bag.webp")).toBe(
      "https://ik.imagekit.io/demo-store/products/bag.webp",
    );

    expect(adapter.getImageUrl("products/bag.webp")).toBe(
      "https://ik.imagekit.io/demo-store/products/bag.webp",
    );

    expect(
      adapter.getImageUrl("https://ik.imagekit.io/demo-store/products/bag.webp", {
        width: 800,
        quality: 85,
        format: "auto",
      }),
    ).toBe("https://ik.imagekit.io/demo-store/products/bag.webp?tr=w-800%2Cq-85%2Cf-auto");
  });

  it("rejects cross-account ImageKit URLs and path-prefix or traversal bypasses", () => {
    const adapter = new ImageKitMediaAdapter(TEST_CONFIG);

    const invalidInputs = [
      "https://evil.example.com/bag.webp",
      "https://ik.imagekit.io/other-account/products/bag.webp",
      "https://ik.imagekit.io/demo-store-evil/products/bag.webp",
      "https://ik.imagekit.io/demo-store",
      "https://ik.imagekit.io/demo-store/",
      "https://ik.imagekit.io/demo-store/../other-account/bag.webp",
      "https://ik.imagekit.io/demo-store/%2e%2e/other-account/bag.webp",
      "https://ik.imagekit.io/demo-store/%2fother-account/bag.webp",
      "https://ik.imagekit.io/demo-store/products\\bag.webp",
      "//evil.example.com/bag.webp",
      "../other-account/bag.webp",
      "/products/%2e%2e/secret.webp",
    ];

    for (const candidate of invalidInputs) {
      expect(() => adapter.getImageUrl(candidate)).toThrowError(MediaStorageError);
    }
  });
});
