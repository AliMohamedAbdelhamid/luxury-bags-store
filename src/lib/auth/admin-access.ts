import {
  AdminAuthError,
  assertAdminSession,
  type AdminSessionResult,
} from "./session";

export type AdminAccessResolution =
  | { status: "authorized"; session: NonNullable<AdminSessionResult> }
  | { status: "unauthenticated" }
  | { status: "forbidden"; session: NonNullable<AdminSessionResult> };

/**
 * Resolves admin route authorization cleanly using `assertAdminSession` without
 * leaking protected data to unauthenticated or non-admin users.
 */
export function resolveAdminAccess(
  sessionData: AdminSessionResult | null | undefined,
): AdminAccessResolution {
  try {
    const verified = assertAdminSession(sessionData);
    return { status: "authorized", session: verified };
  } catch (error) {
    if (
      error instanceof AdminAuthError &&
      error.code === "FORBIDDEN" &&
      sessionData?.user &&
      sessionData.session
    ) {
      return { status: "forbidden", session: sessionData };
    }
    return { status: "unauthenticated" };
  }
}

/**
 * Validates a post-login redirect target so open redirects outside `/admin` are rejected.
 */
export function sanitizeAdminNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) {
    return "/admin";
  }
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/admin") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/admin/login") ||
    trimmed.includes("\\")
  ) {
    return "/admin";
  }
  return trimmed;
}
