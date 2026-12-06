import { isLoopbackHostname } from "./origin";

export const PERMISSIONS_POLICY_VALUE =
  "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()";

export const ADMIN_API_ROBOTS_HEADER = "noindex, nofollow, noarchive";

export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export function buildContentSecurityPolicy(options: {
  nonce: string;
  isDev?: boolean;
  upgradeInsecureRequests?: boolean;
}): string {
  const isDev = Boolean(options.isDev);
  const scriptSrc = [
    "'self'",
    `'nonce-${options.nonce}'`,
    "'strict-dynamic'",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  const connectSrc = isDev ? "'self' ws: wss:" : "'self'";

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://ik.imagekit.io https:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(options.upgradeInsecureRequests ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}

export function isProductionHttpsRequest(options: {
  url: string;
  headers: Headers;
  nodeEnv?: string;
}): boolean {
  if (options.nodeEnv === "development" || options.nodeEnv === "test") {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(options.url);
  } catch {
    return false;
  }

  const host = options.headers.get("host")?.split(",")[0]?.trim() || parsed.hostname;
  const hostname = host.replace(/:\d+$/, "");
  if (isLoopbackHostname(hostname) || isLoopbackHostname(parsed.hostname)) {
    return false;
  }

  const forwardedProto = options.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const proto = forwardedProto || parsed.protocol.replace(/:$/, "").toLowerCase();
  return proto === "https";
}

export function shouldApplyNoIndexHeader(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api" ||
    pathname.startsWith("/api/")
  );
}

export function applySecurityHeaders(options: {
  headers: Headers;
  pathname: string;
  nonce: string;
  isDev?: boolean;
  isProductionHttps?: boolean;
}): void {
  const { headers, pathname, nonce, isDev = false, isProductionHttps = false } = options;

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", PERMISSIONS_POLICY_VALUE);
  headers.set(
    "Content-Security-Policy",
    buildContentSecurityPolicy({
      nonce,
      isDev,
      upgradeInsecureRequests: isProductionHttps,
    }),
  );

  if (isProductionHttps) {
    headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }

  if (shouldApplyNoIndexHeader(pathname)) {
    headers.set("X-Robots-Tag", ADMIN_API_ROBOTS_HEADER);
  }
}
