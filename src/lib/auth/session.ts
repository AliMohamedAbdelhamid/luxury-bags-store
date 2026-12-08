import "server-only";

import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  AuthConfigurationError,
  createAuth,
  type AppAuth,
  type AuthRuntimeEnv,
  type CreateAuthOptions,
} from "./config";

export type AdminSessionResult = Awaited<ReturnType<AppAuth["api"]["getSession"]>>;

export class AdminAuthError extends Error {
  readonly statusCode: 401 | 403;
  readonly code: "UNAUTHORIZED" | "FORBIDDEN";

  constructor(code: "UNAUTHORIZED" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "AdminAuthError";
    this.code = code;
    this.statusCode = code === "UNAUTHORIZED" ? 401 : 403;
  }
}

/**
 * Resolves the request-scoped auth runtime environment from Cloudflare bindings with `process.env` fallback.
 */
export async function getAuthRuntimeEnv(): Promise<AuthRuntimeEnv> {
  const { env } = await getCloudflareContext({ async: true });
  const runtimeEnv = env as AuthRuntimeEnv & Record<string, unknown>;
  const pickString = (
    key:
      | "BETTER_AUTH_SECRET"
      | "BETTER_AUTH_URL"
      | "RESEND_API_KEY"
      | "EMAIL_FROM"
      | "EMAIL_WEBHOOK_URL"
      | "EMAIL_WEBHOOK_BEARER_TOKEN",
  ): string | undefined =>
    typeof runtimeEnv[key] === "string"
      ? (runtimeEnv[key] as string)
      : process.env[key];

  return {
    DB: runtimeEnv.DB,
    BETTER_AUTH_SECRET: pickString("BETTER_AUTH_SECRET"),
    BETTER_AUTH_URL: pickString("BETTER_AUTH_URL"),
    RESEND_API_KEY: pickString("RESEND_API_KEY"),
    EMAIL_FROM: pickString("EMAIL_FROM"),
    EMAIL_WEBHOOK_URL: pickString("EMAIL_WEBHOOK_URL"),
    EMAIL_WEBHOOK_BEARER_TOKEN: pickString("EMAIL_WEBHOOK_BEARER_TOKEN"),
  };
}

/**
 * Resolves a request-scoped Better Auth instance from Cloudflare Worker runtime bindings.
 */
export async function getServerAuth(options?: CreateAuthOptions): Promise<AppAuth> {
  const runtimeEnv = await getAuthRuntimeEnv();
  return createAuth(runtimeEnv, options);
}

/**
 * Validates that a Better Auth session exists and belongs to an authorized `"admin"` role.
 */
export function assertAdminSession<T extends NonNullable<AdminSessionResult>>(
  sessionData: T | null | undefined,
): T {
  if (!sessionData || !sessionData.user || !sessionData.session) {
    throw new AdminAuthError("UNAUTHORIZED", "Authentication required.");
  }

  const role = (sessionData.user as { role?: unknown }).role;
  if (role !== "admin") {
    throw new AdminAuthError("FORBIDDEN", "Administrator privileges required.");
  }

  return sessionData;
}

/**
 * Reads the current authenticated session from incoming headers without throwing.
 */
export async function getAdminSession(requestHeaders?: Headers): Promise<AdminSessionResult> {
  const auth = await getServerAuth();
  const resolvedHeaders = requestHeaders ?? (await headers());
  return auth.api.getSession({
    headers: resolvedHeaders,
  });
}

/**
 * Server-side authorization guard for protected admin routes, Server Actions, and APIs.
 */
export async function requireAdmin(
  requestHeaders?: Headers,
): Promise<NonNullable<AdminSessionResult>> {
  const sessionData = await getAdminSession(requestHeaders);
  return assertAdminSession(sessionData);
}

export type SafeAdminSessionLookup =
  | { status: "ready"; session: AdminSessionResult }
  | { status: "misconfigured"; message: string };

/**
 * Reads the Better Auth session for `/admin` SSR shells while distinguishing
 * missing auth runtime configuration cleanly without weakening fail-closed checks.
 */
export async function getSafeAdminSessionLookup(
  requestHeaders?: Headers,
): Promise<SafeAdminSessionLookup> {
  try {
    const session = await getAdminSession(requestHeaders);
    return { status: "ready", session };
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return { status: "misconfigured", message: error.message };
    }
    throw error;
  }
}
