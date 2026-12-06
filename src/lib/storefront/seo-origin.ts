import {
  collectConfiguredOrigins,
  isLoopbackHostname,
  normalizeHttpOrigin,
  resolveTrustedSiteOrigin,
  type OriginEnvInput,
} from "@/lib/security/origin";

function parseLoopbackRequestHost(
  rawHost: string | null | undefined,
): string | null {
  if (!rawHost) {
    return null;
  }
  const host = rawHost.split(",")[0]?.trim();
  if (!host || /[\s/\\@?]/.test(host)) {
    return null;
  }
  const hostname = host.replace(/:\d+$/, "");
  if (!isLoopbackHostname(hostname)) {
    return null;
  }
  return normalizeHttpOrigin(`http://${host}`);
}

/**
 * Resolves the canonical site origin for SEO outputs (`robots.txt`, `sitemap.xml`,
 * metadataBase, OG/Twitter URLs, and JSON-LD) without relaxing `resolveTrustedSiteOrigin()`.
 *
 * - Always delegates to `resolveTrustedSiteOrigin()` first (returns valid production origin
 *   in prod, or loopback in dev/test).
 * - When running in Cloudflare preview (`NODE_ENV === "production"` locally) with an explicit
 *   loopback origin in runtime env (e.g. `.dev.vars`) AND an incoming loopback `Host` header
 *   (and no non-loopback `x-forwarded-host`), returns the matching local `http://` origin.
 * - Fails closed (`null`) if env config is missing, malformed, or the incoming `Host` is not loopback.
 */
export function resolveSeoOrigin(options?: {
  env?: OriginEnvInput;
  requestHeaders?: Headers | null;
  requestUrl?: string | null;
}): string | null {
  const trusted = resolveTrustedSiteOrigin(options);
  if (trusted) {
    return trusted;
  }

  const configuredOrigins = collectConfiguredOrigins(options?.env);
  if (configuredOrigins.length === 0) {
    return null;
  }

  const hasExplicitLoopbackConfig = configuredOrigins.some((origin) => {
    try {
      return isLoopbackHostname(new URL(origin).hostname);
    } catch {
      return false;
    }
  });
  if (!hasExplicitLoopbackConfig) {
    return null;
  }

  const rawForwardedHost = options?.requestHeaders?.get("x-forwarded-host");
  if (rawForwardedHost) {
    const forwardedLoopback = parseLoopbackRequestHost(rawForwardedHost);
    if (!forwardedLoopback) {
      return null;
    }
  }

  const rawHost = options?.requestHeaders?.get("host");
  if (rawHost) {
    return parseLoopbackRequestHost(rawHost);
  }

  if (options?.requestUrl) {
    const reqOrigin = normalizeHttpOrigin(options.requestUrl);
    if (reqOrigin) {
      try {
        if (isLoopbackHostname(new URL(reqOrigin).hostname)) {
          return reqOrigin;
        }
      } catch {
        return null;
      }
    }
  }

  return null;
}
