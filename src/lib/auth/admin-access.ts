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

const INTERNAL_ADMIN_ORIGIN = "https://admin.local";

/**
 * Validates a post-login redirect target so only safe internal `/admin` routes
 * (optionally with query parameters) are accepted.
 */
export function sanitizeAdminNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) {
    return "/admin";
  }

  // Reject ASCII control characters (CR, LF, tab, null, etc.) before trimming/parsing.
  if (/[\u0000-\u001f\u007f]/.test(rawNext)) {
    return "/admin";
  }

  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /%5c/i.test(trimmed)
  ) {
    return "/admin";
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, INTERNAL_ADMIN_ORIGIN);
  } catch {
    return "/admin";
  }

  if (
    parsed.origin !== INTERNAL_ADMIN_ORIGIN ||
    parsed.pathname.startsWith("//") ||
    (parsed.pathname !== "/admin" && !parsed.pathname.startsWith("/admin/")) ||
    parsed.pathname === "/admin/login" ||
    parsed.pathname.startsWith("/admin/login/")
  ) {
    return "/admin";
  }

  return `${parsed.pathname}${parsed.search}`;
}
