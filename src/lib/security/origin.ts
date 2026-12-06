const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export interface OriginEnvInput {
  NEXT_PUBLIC_SITE_URL?: unknown;
  BETTER_AUTH_URL?: unknown;
  NODE_ENV?: unknown;
}

export function normalizeHttpOrigin(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password
  ) {
    return null;
  }

  return parsed.origin;
}

export function isLoopbackHostname(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname.trim().toLowerCase());
}

function parseUrlOrigin(rawOrigin: string): string | null {
  const trimmed = rawOrigin.trim();
  if (!trimmed || trimmed === "null") {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }

  // Ensure Origin header carries no trailing slash beyond canonical URL.origin.
  if (trimmed !== parsed.origin) {
    return null;
  }

  return parsed.origin;
}

export function collectConfiguredOrigins(env?: OriginEnvInput): string[] {
  const origins: string[] = [];
  const candidates = [
    env?.NEXT_PUBLIC_SITE_URL,
    env?.BETTER_AUTH_URL,
    typeof process !== "undefined" ? process.env.NEXT_PUBLIC_SITE_URL : undefined,
    typeof process !== "undefined" ? process.env.BETTER_AUTH_URL : undefined,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeHttpOrigin(candidate);
    if (normalized && !origins.includes(normalized)) {
      origins.push(normalized);
    }
  }
  return origins;
}

export function hasProductionConfiguredOrigin(configuredOrigins: readonly string[]): boolean {
  return configuredOrigins.some((origin) => {
    try {
      const parsed = new URL(origin);
      return !isLoopbackHostname(parsed.hostname);
    } catch {
      return false;
    }
  });
}

function parseCandidateHostOrigin(
  rawHost: string | null | undefined,
  rawProto: string | null | undefined,
): string | null {
  if (!rawHost) {
    return null;
  }
  const host = rawHost.split(",")[0]?.trim();
  if (!host || /[\s/\\@?]/.test(host)) {
    return null;
  }
  const protoCandidate = rawProto?.split(",")[0]?.trim().toLowerCase();
  const isLoopback = isLoopbackHostname(host.replace(/:\d+$/, ""));
  const proto =
    protoCandidate === "http" || protoCandidate === "https"
      ? protoCandidate
      : isLoopback
        ? "http"
        : "https";

  return normalizeHttpOrigin(`${proto}://${host}`);
}

export function isProductionEnvironment(env?: OriginEnvInput): boolean {
  if (typeof env?.NODE_ENV === "string") {
    return env.NODE_ENV === "production";
  }
  return typeof process !== "undefined" && process.env.NODE_ENV === "production";
}

/**
 * Resolves the canonical site origin without blindly trusting spoofed `X-Forwarded-Host` / `Host` headers.
 * - Uses configured non-loopback `NEXT_PUBLIC_SITE_URL` / `BETTER_AUTH_URL` strictly in production.
 * - Fails closed (`null`) in production if neither variable provides a valid non-loopback origin.
 * - Allows matching local loopback hosts (`localhost`, `127.0.0.1`, `[::1]`) only in non-production dev/test.
 */
export function resolveTrustedSiteOrigin(options?: {
  env?: OriginEnvInput;
  requestHeaders?: Headers | null;
  requestUrl?: string | null;
}): string | null {
  const configuredOrigins = collectConfiguredOrigins(options?.env);
  const primaryConfigured = configuredOrigins[0] ?? null;

  if (hasProductionConfiguredOrigin(configuredOrigins)) {
    return primaryConfigured;
  }

  if (isProductionEnvironment(options?.env)) {
    return null;
  }

  const headerHost = options?.requestHeaders?.get("host");
  const headerProto = options?.requestHeaders?.get("x-forwarded-proto");
  const fromHost = parseCandidateHostOrigin(headerHost, headerProto);
  if (fromHost) {
    const parsedHost = new URL(fromHost);
    if (isLoopbackHostname(parsedHost.hostname)) {
      return fromHost;
    }
  }

  if (options?.requestUrl) {
    const fromRequestUrl = normalizeHttpOrigin(options.requestUrl);
    if (fromRequestUrl) {
      const parsedReq = new URL(fromRequestUrl);
      if (isLoopbackHostname(parsedReq.hostname)) {
        return fromRequestUrl;
      }
    }
  }

  // Only inspect x-forwarded-host when no direct loopback host matched, and still require exact loopback or configured match.
  const forwardedHost = options?.requestHeaders?.get("x-forwarded-host");
  const fromForwarded = parseCandidateHostOrigin(forwardedHost, headerProto);
  if (fromForwarded) {
    const parsedForwarded = new URL(fromForwarded);
    if (
      configuredOrigins.includes(fromForwarded) ||
      isLoopbackHostname(parsedForwarded.hostname)
    ) {
      return fromForwarded;
    }
  }

  return primaryConfigured;
}

export type AdminOriginValidationResult =
  | { ok: true; origin: string }
  | { ok: false; reason: string };

/**
 * Strict same-origin CSRF verification for state-changing `/api/admin/*` requests.
 * Rejects missing, `"null"`, malformed, or untrusted Origin headers (and cross-site `Sec-Fetch-Site`).
 */
export function validateAdminMutationOrigin(options: {
  method: string;
  originHeader: string | null;
  secFetchSiteHeader?: string | null;
  requestUrl?: string | null;
  env?: OriginEnvInput;
}): AdminOriginValidationResult {
  const method = options.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true, origin: "" };
  }

  const secFetchSite = options.secFetchSiteHeader?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return { ok: false, reason: "Cross-site admin request rejected." };
  }

  if (!options.originHeader) {
    return { ok: false, reason: "Missing Origin header on state-changing admin request." };
  }

  const parsedOrigin = parseUrlOrigin(options.originHeader);
  if (!parsedOrigin) {
    return { ok: false, reason: "Malformed or null Origin header on admin request." };
  }

  const configuredOrigins = collectConfiguredOrigins(options.env);
  if (configuredOrigins.includes(parsedOrigin)) {
    return { ok: true, origin: parsedOrigin };
  }

  // If a non-loopback production origin is configured, never allow non-matching origins (even loopback).
  if (hasProductionConfiguredOrigin(configuredOrigins)) {
    return { ok: false, reason: `Untrusted request Origin "${parsedOrigin}".` };
  }

  const isProd = isProductionEnvironment(options.env);
  const hasLoopbackConfig =
    configuredOrigins.length > 0 &&
    configuredOrigins.every((origin) => {
      try {
        return isLoopbackHostname(new URL(origin).hostname);
      } catch {
        return false;
      }
    });

  // In production without any valid configured origin, fail closed.
  if (isProd && !hasLoopbackConfig) {
    return { ok: false, reason: `Untrusted request Origin "${parsedOrigin}".` };
  }

  // In local dev or local Cloudflare preview (explicitly configured with loopback BETTER_AUTH_URL),
  // allow exact same-origin loopback requests (e.g., localhost vs 127.0.0.1 on the same preview port).
  const parsedOriginUrl = new URL(parsedOrigin);
  if (isLoopbackHostname(parsedOriginUrl.hostname)) {
    if (!options.requestUrl) {
      return { ok: true, origin: parsedOrigin };
    }
    const requestOrigin = normalizeHttpOrigin(options.requestUrl);
    if (requestOrigin && requestOrigin === parsedOrigin) {
      return { ok: true, origin: parsedOrigin };
    }
  }

  return { ok: false, reason: `Untrusted request Origin "${parsedOrigin}".` };
}
