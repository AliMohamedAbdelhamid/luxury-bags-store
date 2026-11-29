import "server-only";

import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  AuthConfigurationError,
  createAuth,
  type AppAuth,
  type AuthRuntimeEnv,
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
 * Resolves a request-scoped Better Auth instance from Cloudflare Worker runtime bindings.
 */
export async function getServerAuth(options?: { enableNextCookies?: boolean }): Promise<AppAuth> {
  const { env } = await getCloudflareContext({ async: true });
  const runtimeEnv = env as AuthRuntimeEnv & Record<string, unknown>;

  return createAuth(
    {
      DB: runtimeEnv.DB,
      BETTER_AUTH_SECRET:
        typeof runtimeEnv.BETTER_AUTH_SECRET === "string"
          ? runtimeEnv.BETTER_AUTH_SECRET
          : process.env.BETTER_AUTH_SECRET,
      BETTER_AUTH_URL:
        typeof runtimeEnv.BETTER_AUTH_URL === "string"
          ? runtimeEnv.BETTER_AUTH_URL
          : process.env.BETTER_AUTH_URL,
    },
    options,
  );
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
