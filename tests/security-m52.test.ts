import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  ADMIN_API_ROBOTS_HEADER,
  applySecurityHeaders,
  buildContentSecurityPolicy,
  generateCspNonce,
  isProductionHttpsRequest,
  PERMISSIONS_POLICY_VALUE,
  shouldApplyNoIndexHeader,
} from "@/lib/security/headers";
import {
  resolveTrustedSiteOrigin,
  validateAdminMutationOrigin,
} from "@/lib/security/origin";
import { proxy } from "@/proxy";

describe("M5.2 HTTP security headers & proxy enforcement", () => {
  it("applies required security headers and nonce-based CSP cleanly on public storefront responses", () => {
    const req = new NextRequest("https://maison.example.com/ar/products", {
      headers: {
        host: "maison.example.com",
        "x-forwarded-proto": "https",
      },
    });

    const res = proxy(req);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(res.headers.get("permissions-policy")).toBe(PERMISSIONS_POLICY_VALUE);
    expect(res.headers.get("x-robots-tag")).toBeNull();

    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("https://ik.imagekit.io");
  });

  it("sets X-Robots-Tag noindex/nofollow/noarchive on /admin/* and /api/* responses", () => {
    expect(shouldApplyNoIndexHeader("/admin")).toBe(true);
    expect(shouldApplyNoIndexHeader("/admin/login")).toBe(true);
    expect(shouldApplyNoIndexHeader("/admin/settings")).toBe(true);
    expect(shouldApplyNoIndexHeader("/api/admin/settings")).toBe(true);
    expect(shouldApplyNoIndexHeader("/api/health")).toBe(true);
    expect(shouldApplyNoIndexHeader("/")).toBe(false);
    expect(shouldApplyNoIndexHeader("/ar/products")).toBe(false);

    const adminRes = proxy(new NextRequest("http://127.0.0.1:8790/admin/login"));
    expect(adminRes.headers.get("x-robots-tag")).toBe(ADMIN_API_ROBOTS_HEADER);
    expect(adminRes.headers.get("strict-transport-security")).toBeNull();

    const apiRes = proxy(
      new NextRequest("http://127.0.0.1:8790/api/admin/products"),
    );
    expect(apiRes.headers.get("x-robots-tag")).toBe(ADMIN_API_ROBOTS_HEADER);
  });

  it("applies Strict-Transport-Security only on production HTTPS requests and blocks forwarded-host HSTS bypass", () => {
    const prodHeaders = new Headers({
      host: "maison.example.com",
      "x-forwarded-proto": "https",
      "x-forwarded-host": "localhost",
    });
    expect(
      isProductionHttpsRequest({
        url: "https://maison.example.com/admin",
        headers: prodHeaders,
        nodeEnv: "production",
      }),
    ).toBe(true);

    const outHeaders = new Headers();
    applySecurityHeaders({
      headers: outHeaders,
      pathname: "/admin",
      nonce: generateCspNonce(),
      isDev: false,
      isProductionHttps: true,
    });
    expect(outHeaders.get("strict-transport-security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(outHeaders.get("content-security-policy")).toContain(
      "upgrade-insecure-requests",
    );

    const devCsp = buildContentSecurityPolicy({
      nonce: "abc123",
      isDev: true,
      upgradeInsecureRequests: false,
    });
    expect(devCsp).toContain("'unsafe-eval'");
    expect(devCsp).not.toContain("upgrade-insecure-requests");

    expect(
      isProductionHttpsRequest({
        url: "http://127.0.0.1:8790/",
        headers: new Headers({ host: "127.0.0.1:8790" }),
        nodeEnv: "production",
      }),
    ).toBe(false);
  });
});

describe("M5.2 Host header trust & CSRF origin validation", () => {
  it("ignores spoofed x-forwarded-host and host headers when a production origin is configured", () => {
    const spoofedHeaders = new Headers({
      host: "evil.attacker.test",
      "x-forwarded-host": "phishing.attacker.test",
      "x-forwarded-proto": "https",
    });

    const resolved = resolveTrustedSiteOrigin({
      env: {
        NEXT_PUBLIC_SITE_URL: "https://maison.example.com/store",
        BETTER_AUTH_URL: "https://maison.example.com",
      },
      requestHeaders: spoofedHeaders,
    });
    expect(resolved).toBe("https://maison.example.com");

    const loopbackSpoof = resolveTrustedSiteOrigin({
      env: {
        BETTER_AUTH_URL: "https://maison.example.com",
      },
      requestHeaders: new Headers({
        host: "127.0.0.1:8790",
        "x-forwarded-host": "127.0.0.1:8790",
      }),
    });
    expect(loopbackSpoof).toBe("https://maison.example.com");
  });

  it("allows localhost and 127.0.0.1 in local preview while rejecting non-loopback spoofed hosts", () => {
    expect(
      resolveTrustedSiteOrigin({
        env: { BETTER_AUTH_URL: "http://127.0.0.1:8787" },
        requestHeaders: new Headers({ host: "127.0.0.1:8790" }),
      }),
    ).toBe("http://127.0.0.1:8790");

    expect(
      resolveTrustedSiteOrigin({
        env: { BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({ host: "localhost:8790" }),
      }),
    ).toBe("http://localhost:8790");

    expect(
      resolveTrustedSiteOrigin({
        env: { BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({
          host: "evil.attacker.test",
          "x-forwarded-host": "evil.attacker.test",
        }),
      }),
    ).toBe("http://127.0.0.1:8790");
  });

  it("fails closed (returns null) in production when site origin config is missing, malformed, or loopback-only", () => {
    const loopbackHeaders = new Headers({
      host: "127.0.0.1:8787",
      "x-forwarded-host": "localhost:3000",
      "x-forwarded-proto": "http",
    });

    // Missing both NEXT_PUBLIC_SITE_URL and BETTER_AUTH_URL in production
    expect(
      resolveTrustedSiteOrigin({
        env: { NODE_ENV: "production" },
        requestHeaders: loopbackHeaders,
        requestUrl: "http://127.0.0.1:8787/products/bag",
      }),
    ).toBeNull();

    // Malformed values in production
    expect(
      resolveTrustedSiteOrigin({
        env: {
          NODE_ENV: "production",
          NEXT_PUBLIC_SITE_URL: "not-a-valid-url",
          BETTER_AUTH_URL: "ftp://invalid.scheme.example",
        },
        requestHeaders: loopbackHeaders,
      }),
    ).toBeNull();

    // Loopback-only configured origin in production (must fail closed, never reflect loopback)
    expect(
      resolveTrustedSiteOrigin({
        env: {
          NODE_ENV: "production",
          BETTER_AUTH_URL: "http://127.0.0.1:8787",
        },
        requestHeaders: loopbackHeaders,
      }),
    ).toBeNull();

    expect(
      resolveTrustedSiteOrigin({
        env: {
          NODE_ENV: "production",
          NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        },
        requestHeaders: new Headers({ host: "localhost:3000" }),
      }),
    ).toBeNull();

    // Preserves valid non-loopback production origin even if Host/X-Forwarded-Host are spoofed
    expect(
      resolveTrustedSiteOrigin({
        env: {
          NODE_ENV: "production",
          BETTER_AUTH_URL: "https://maison.example.com",
        },
        requestHeaders: loopbackHeaders,
      }),
    ).toBe("https://maison.example.com");
  });

  it("validates Origin strictly for state-changing admin mutations without blocking GET/HEAD", () => {
    expect(
      validateAdminMutationOrigin({
        method: "GET",
        originHeader: null,
        env: { BETTER_AUTH_URL: "https://maison.example.com" },
      }).ok,
    ).toBe(true);

    expect(
      validateAdminMutationOrigin({
        method: "POST",
        originHeader: "https://maison.example.com",
        secFetchSiteHeader: "same-origin",
        env: { BETTER_AUTH_URL: "https://maison.example.com" },
      }).ok,
    ).toBe(true);

    expect(
      validateAdminMutationOrigin({
        method: "PUT",
        originHeader: null,
        env: { BETTER_AUTH_URL: "https://maison.example.com" },
      }).ok,
    ).toBe(false);

    expect(
      validateAdminMutationOrigin({
        method: "DELETE",
        originHeader: "null",
        env: { BETTER_AUTH_URL: "https://maison.example.com" },
      }).ok,
    ).toBe(false);

    expect(
      validateAdminMutationOrigin({
        method: "PATCH",
        originHeader: "https://evil.example.com",
        env: { BETTER_AUTH_URL: "https://maison.example.com" },
      }).ok,
    ).toBe(false);

    expect(
      validateAdminMutationOrigin({
        method: "POST",
        originHeader: "https://maison.example.com",
        secFetchSiteHeader: "cross-site",
        env: { BETTER_AUTH_URL: "https://maison.example.com" },
      }).ok,
    ).toBe(false);

    // Local preview exact-origin loopback works while mismatched port or non-loopback is rejected
    expect(
      validateAdminMutationOrigin({
        method: "POST",
        originHeader: "http://127.0.0.1:8790",
        requestUrl: "http://127.0.0.1:8790/api/admin/products",
        env: { BETTER_AUTH_URL: "http://127.0.0.1:8787" },
      }).ok,
    ).toBe(true);

    expect(
      validateAdminMutationOrigin({
        method: "POST",
        originHeader: "http://127.0.0.1:9999",
        requestUrl: "http://127.0.0.1:8790/api/admin/products",
        env: { BETTER_AUTH_URL: "http://127.0.0.1:8787" },
      }).ok,
    ).toBe(false);
  });
});
