import "server-only";

import { NextResponse } from "next/server";
import { AuthConfigurationError } from "@/lib/auth/config";
import { AdminAuthError, requireAdmin } from "@/lib/auth/session";
import { MediaStorageError } from "@/lib/media/storage";
import { AdminCollectionServiceError } from "./collections";
import { AdminInventoryServiceError } from "./inventory";
import { AdminProductServiceError } from "./products";

export function adminJson(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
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
  if (error instanceof AdminProductServiceError) {
    return adminJson(
      {
        error: error.message,
        code: error.code,
        fieldErrors: error.fieldErrors,
      },
      error.statusCode,
    );
  }
  if (error instanceof AdminCollectionServiceError) {
    return adminJson(
      {
        error: error.message,
        code: error.code,
        fieldErrors: error.fieldErrors,
      },
      error.statusCode,
    );
  }
  if (error instanceof AdminInventoryServiceError) {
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
  return requireAdmin(request.headers);
}
