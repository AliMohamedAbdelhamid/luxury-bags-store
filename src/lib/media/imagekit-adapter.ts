import "server-only";

import {
  MAX_IMAGE_SIZE_BYTES,
  MediaStorageError,
  type GetImageUrlOptions,
  type MediaStorageProvider,
  type StoredImage,
  type UploadImageInput,
  validateImageInput,
} from "./storage";

const IMAGEKIT_UPLOAD_ENDPOINT = "https://upload.imagekit.io/api/v1/files/upload";
const IMAGEKIT_FILES_ENDPOINT = "https://api.imagekit.io/v1/files";

export interface ImageKitConfig {
  urlEndpoint: string;
  privateKey: string;
  publicKey?: string;
  defaultFolder?: string;
  maxUploadBytes?: number;
  fetchFn?: typeof fetch;
}

interface NormalizedEndpoint {
  baseUrl: string;
  origin: string;
  basePath: string;
}

interface ImageKitUploadResponse {
  fileId?: string;
  name?: string;
  url?: string;
  filePath?: string;
  size?: number;
  width?: number;
  height?: number;
  message?: string;
}

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new MediaStorageError(
      "SERVER_ONLY_ERROR",
      "ImageKit privileged media operations must only execute on the server.",
      500,
    );
  }
}

function normalizeUrlEndpoint(endpoint: string): NormalizedEndpoint {
  const trimmed = endpoint.trim().replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new MediaStorageError("CONFIG_ERROR", "IMAGEKIT_URL_ENDPOINT must be a valid URL.", 500);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new MediaStorageError("CONFIG_ERROR", "IMAGEKIT_URL_ENDPOINT must use HTTP or HTTPS.", 500);
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new MediaStorageError(
      "CONFIG_ERROR",
      "IMAGEKIT_URL_ENDPOINT must not contain credentials, query strings, or fragments.",
      500,
    );
  }

  const basePath = parsed.pathname.replace(/\/+$/, "");
  return {
    baseUrl: `${parsed.origin}${basePath}`,
    origin: parsed.origin,
    basePath,
  };
}

function assertSafePathSegments(rawPath: string): string[] {
  if (!rawPath || rawPath.includes("\\")) {
    throw new MediaStorageError("URL_ERROR", "Image path contains invalid characters.", 400);
  }

  const segments = rawPath.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new MediaStorageError("URL_ERROR", "Image path must reference a file.", 400);
  }

  for (const segment of segments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new MediaStorageError("URL_ERROR", "Image path contains malformed encoding.", 400);
    }

    if (
      segment === "." ||
      segment === ".." ||
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\")
    ) {
      throw new MediaStorageError("URL_ERROR", "Image path traversal is not allowed.", 400);
    }
  }

  return segments;
}

function buildBasicAuthHeader(privateKey: string): string {
  const trimmed = privateKey.trim();
  if (!trimmed) {
    throw new MediaStorageError("CONFIG_ERROR", "IMAGEKIT_PRIVATE_KEY is missing.", 500);
  }
  return `Basic ${btoa(`${trimmed}:`)}`;
}

function sanitizeFolder(folder?: string): string | undefined {
  if (!folder) {
    return undefined;
  }
  const cleaned = folder.trim().replace(/\/+/g, "/");
  if (!cleaned) {
    return undefined;
  }
  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}

function buildTransformString(options?: GetImageUrlOptions): string | null {
  if (!options) {
    return null;
  }

  const parts: string[] = [];
  if (options.width && Number.isInteger(options.width) && options.width > 0) {
    parts.push(`w-${options.width}`);
  }
  if (options.height && Number.isInteger(options.height) && options.height > 0) {
    parts.push(`h-${options.height}`);
  }
  if (options.quality && Number.isInteger(options.quality) && options.quality >= 1 && options.quality <= 100) {
    parts.push(`q-${options.quality}`);
  }
  if (options.format) {
    parts.push(`f-${options.format}`);
  }

  return parts.length > 0 ? parts.join(",") : null;
}

/**
 * Reads ImageKit configuration from server-side environment bindings without exposing secrets.
 */
export function createImageKitConfigFromEnv(
  env: Record<string, string | undefined>,
): ImageKitConfig {
  assertServerOnly();

  const urlEndpoint = env.IMAGEKIT_URL_ENDPOINT?.trim();
  const privateKey = env.IMAGEKIT_PRIVATE_KEY?.trim();

  if (!urlEndpoint || !privateKey) {
    throw new MediaStorageError(
      "CONFIG_ERROR",
      "ImageKit server configuration requires IMAGEKIT_URL_ENDPOINT and IMAGEKIT_PRIVATE_KEY.",
      500,
    );
  }

  return {
    urlEndpoint,
    privateKey,
    publicKey: env.IMAGEKIT_PUBLIC_KEY?.trim() || undefined,
    defaultFolder: env.IMAGEKIT_UPLOAD_FOLDER?.trim() || undefined,
  };
}

/**
 * Server-side ImageKit REST adapter implementing the provider-independent MediaStorageProvider interface.
 */
export class ImageKitMediaAdapter implements MediaStorageProvider {
  private readonly endpoint: NormalizedEndpoint;
  private readonly privateKey: string;
  private readonly defaultFolder?: string;
  private readonly maxUploadBytes: number;
  private readonly fetchFn: typeof fetch;

  constructor(config: ImageKitConfig) {
    assertServerOnly();
    this.endpoint = normalizeUrlEndpoint(config.urlEndpoint);
    if (!config.privateKey.trim()) {
      throw new MediaStorageError("CONFIG_ERROR", "IMAGEKIT_PRIVATE_KEY must not be empty.", 500);
    }
    this.privateKey = config.privateKey.trim();
    this.defaultFolder = sanitizeFolder(config.defaultFolder);
    this.maxUploadBytes = config.maxUploadBytes ?? MAX_IMAGE_SIZE_BYTES;
    this.fetchFn = config.fetchFn ?? fetch;
  }

  async uploadImage(input: UploadImageInput): Promise<StoredImage> {
    assertServerOnly();

    const { sanitizedFileName, normalizedMimeType, actualSizeBytes } = validateImageInput(
      input,
      this.maxUploadBytes,
    );
    const folder = sanitizeFolder(input.folder) ?? this.defaultFolder;

    const blob =
      input.file instanceof Blob
        ? input.file
        : new Blob([new Uint8Array(input.file)], { type: normalizedMimeType });

    const formData = new FormData();
    formData.append("file", blob, sanitizedFileName);
    formData.append("fileName", sanitizedFileName);
    formData.append("useUniqueFileName", "true");
    if (folder) {
      formData.append("folder", folder);
    }
    if (input.tags && input.tags.length > 0) {
      formData.append("tags", input.tags.join(","));
    }

    let response: Response;
    try {
      response = await this.fetchFn(IMAGEKIT_UPLOAD_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: buildBasicAuthHeader(this.privateKey),
        },
        body: formData,
      });
    } catch {
      throw new MediaStorageError(
        "UPLOAD_FAILED",
        "Unable to reach ImageKit upload service.",
        502,
      );
    }

    let payload: ImageKitUploadResponse | null = null;
    try {
      payload = (await response.json()) as ImageKitUploadResponse;
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.fileId || !payload.url || !payload.filePath) {
      const reason = payload?.message ? `: ${payload.message}` : "";
      throw new MediaStorageError(
        "UPLOAD_FAILED",
        `ImageKit upload failed with status ${response.status}${reason}`,
        response.status >= 400 && response.status < 600 ? response.status : 502,
      );
    }

    return {
      fileId: payload.fileId,
      url: payload.url,
      filePath: payload.filePath,
      name: payload.name ?? sanitizedFileName,
      mimeType: normalizedMimeType,
      sizeBytes: payload.size ?? actualSizeBytes,
      width: payload.width,
      height: payload.height,
      provider: "imagekit",
    };
  }

  async deleteImage(fileId: string): Promise<void> {
    assertServerOnly();

    const trimmedId = fileId.trim();
    if (!trimmedId || !/^[a-zA-Z0-9_-]+$/.test(trimmedId)) {
      throw new MediaStorageError("VALIDATION_ERROR", "Invalid ImageKit fileId.", 400);
    }

    let response: Response;
    try {
      response = await this.fetchFn(`${IMAGEKIT_FILES_ENDPOINT}/${encodeURIComponent(trimmedId)}`, {
        method: "DELETE",
        headers: {
          Authorization: buildBasicAuthHeader(this.privateKey),
        },
      });
    } catch {
      throw new MediaStorageError(
        "DELETE_FAILED",
        "Unable to reach ImageKit delete service.",
        502,
      );
    }

    if (!response.ok) {
      throw new MediaStorageError(
        "DELETE_FAILED",
        `ImageKit delete failed with status ${response.status}.`,
        response.status >= 400 && response.status < 600 ? response.status : 502,
      );
    }
  }

  getImageUrl(filePathOrUrl: string, options?: GetImageUrlOptions): string {
    const trimmed = filePathOrUrl.trim();
    if (!trimmed) {
      throw new MediaStorageError("URL_ERROR", "Image path or URL must not be empty.", 400);
    }
    if (trimmed.includes("\\")) {
      throw new MediaStorageError("URL_ERROR", "Image path contains invalid characters.", 400);
    }

    let targetUrl: URL;
    if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) || trimmed.startsWith("//")) {
      if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
        throw new MediaStorageError("URL_ERROR", "Unsupported image URL scheme.", 400);
      }

      const schemeEnd = trimmed.indexOf("://") + 3;
      const authorityAndPath = trimmed.slice(schemeEnd).split(/[?#]/, 1)[0] ?? "";
      const firstSlash = authorityAndPath.indexOf("/");
      const rawPath = firstSlash === -1 ? "" : authorityAndPath.slice(firstSlash);
      assertSafePathSegments(rawPath);

      try {
        targetUrl = new URL(trimmed);
      } catch {
        throw new MediaStorageError("URL_ERROR", "Invalid image URL.", 400);
      }

      if (targetUrl.username || targetUrl.password) {
        throw new MediaStorageError("URL_ERROR", "Image URL must not contain credentials.", 400);
      }

      if (targetUrl.origin !== this.endpoint.origin) {
        throw new MediaStorageError(
          "URL_ERROR",
          "Image URL does not match configured ImageKit endpoint.",
          400,
        );
      }

      assertSafePathSegments(targetUrl.pathname);

      const expectedPrefix = this.endpoint.basePath ? `${this.endpoint.basePath}/` : "/";
      if (!targetUrl.pathname.startsWith(expectedPrefix)) {
        throw new MediaStorageError(
          "URL_ERROR",
          "Image URL does not belong to configured ImageKit account path.",
          400,
        );
      }

      const relativeSegmentPath = targetUrl.pathname.slice(expectedPrefix.length);
      assertSafePathSegments(relativeSegmentPath);
    } else {
      const pathWithoutQueryOrHash = trimmed.split(/[?#]/, 1)[0] ?? "";
      const segments = assertSafePathSegments(pathWithoutQueryOrHash);
      const queryPart = trimmed.includes("?") ? trimmed.slice(trimmed.indexOf("?")) : "";
      if (trimmed.includes("#")) {
        throw new MediaStorageError("URL_ERROR", "Image path must not contain URL fragments.", 400);
      }
      targetUrl = new URL(`${this.endpoint.baseUrl}/${segments.join("/")}${queryPart}`);
    }

    const transform = buildTransformString(options);
    if (transform) {
      targetUrl.searchParams.set("tr", transform);
    }

    return targetUrl.toString();
  }
}
