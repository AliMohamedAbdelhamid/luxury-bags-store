import "server-only";

import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AuthConfigurationError } from "@/lib/auth/config";
import { AdminAuthError, requireAdmin } from "@/lib/auth/session";
import { MediaStorageError } from "@/lib/media/storage";
import { ADMIN_API_ROBOTS_HEADER } from "@/lib/security/headers";
import {
  validateAdminMutationOrigin,
  type OriginEnvInput,
} from "@/lib/security/origin";
import { AdminCollectionServiceError } from "./collections";
import { AdminInventoryServiceError } from "./inventory";
import { AdminProductServiceError } from "./products";
import { AdminSettingsServiceError } from "./settings";

export function adminJson(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": ADMIN_API_ROBOTS_HEADER,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function handleAdminApiError(error: unknown): NextResponse {
  if (error instanceof AdminAuthError) {
    return adminJson(
      { error: error.message, code: error.code },
      error.statusCode,
    );
  }
  if (error instanceof AuthConfigurationError) {
    return adminJson(
      { error: error.message, code: "CONFIG_ERROR" },
      503,
    );
  }
  if (
    error instanceof AdminProductServiceError ||
    error instanceof AdminCollectionServiceError ||
    error instanceof AdminInventoryServiceError ||
    error instanceof AdminSettingsServiceError
  ) {
    return adminJson(
      {
        error: error.message,
        code: error.code,
        fieldErrors: error.fieldErrors,
      },
      error.statusCode,
    );
  }
  if (error instanceof MediaStorageError) {
    return adminJson(
      { error: error.message, code: error.code },
      error.statusCode,
    );
  }

  return adminJson(
    { error: "An unexpected server error occurred.", code: "INTERNAL_ERROR" },
    500,
  );
}

export async function requireAdminApi(request: Request) {
  const session = await requireAdmin(request.headers);

  let runtimeEnv: OriginEnvInput | undefined;
  try {
    const { env } = await getCloudflareContext({ async: true });
    runtimeEnv = env as OriginEnvInput;
  } catch {
    // Outside Cloudflare Worker context
  }

  const originCheck = validateAdminMutationOrigin({
    method: request.method,
    originHeader: request.headers.get("origin"),
    secFetchSiteHeader: request.headers.get("sec-fetch-site"),
    requestUrl: request.url,
    env: runtimeEnv,
  });

  if (!originCheck.ok) {
    throw new AdminAuthError("FORBIDDEN", originCheck.reason);
  }

  return session;
}
