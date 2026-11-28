import { describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { AuthConfigurationError, resolveAuthRuntimeConfig } from "@/lib/auth/config";
import { AdminAuthError, assertAdminSession } from "@/lib/auth/session";

describe("Better Auth default password hashing", () => {
  it("hashes with unique 16-byte hex salts in Better Auth salt:hash format and verifies matching passwords", async () => {
    const hashA = await hashPassword("Sup3rS3cure!Passw0rd");
    const hashB = await hashPassword("Sup3rS3cure!Passw0rd");

    expect(hashA).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(hashB).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(hashA).not.toBe(hashB);
    expect(hashA.startsWith("scrypt$")).toBe(false);
    expect(hashA).not.toContain("Sup3rS3cure");

    await expect(
      verifyPassword({ hash: hashA, password: "Sup3rS3cure!Passw0rd" }),
    ).resolves.toBe(true);
    await expect(
      verifyPassword({ hash: hashA, password: "WrongPassword123!" }),
    ).resolves.toBe(false);
    await expect(
      verifyPassword({ hash: "invalid-format", password: "Sup3rS3cure!Passw0rd" }),
    ).rejects.toThrow();
  });
});

describe("resolveAuthRuntimeConfig", () => {
  const fakeD1 = {} as D1Database;

  it("rejects missing or short BETTER_AUTH_SECRET", () => {
    expect(() =>
      resolveAuthRuntimeConfig({
        DB: fakeD1,
        BETTER_AUTH_SECRET: "too-short",
        BETTER_AUTH_URL: "https://example.workers.dev",
      }),
    ).toThrowError(AuthConfigurationError);
  });

  it("rejects missing or invalid BETTER_AUTH_URL", () => {
    expect(() =>
      resolveAuthRuntimeConfig({
        DB: fakeD1,
        BETTER_AUTH_SECRET: "a-very-long-random-secret-key-at-least-32-chars",
        BETTER_AUTH_URL: "ftp://example.com",
      }),
    ).toThrowError(AuthConfigurationError);
  });

  it("enables Secure cookies for HTTPS origins and allows HTTP for local preview", () => {
    const prod = resolveAuthRuntimeConfig({
      DB: fakeD1,
      BETTER_AUTH_SECRET: "a-very-long-random-secret-key-at-least-32-chars",
      BETTER_AUTH_URL: "https://luxury-bags-store.example.workers.dev/",
    });
    expect(prod.baseURL).toBe("https://luxury-bags-store.example.workers.dev");
    expect(prod.useSecureCookies).toBe(true);

    const local = resolveAuthRuntimeConfig({
      DB: fakeD1,
      BETTER_AUTH_SECRET: "a-very-long-random-secret-key-at-least-32-chars",
      BETTER_AUTH_URL: "http://127.0.0.1:8787",
    });
    expect(local.useSecureCookies).toBe(false);
  });
});

describe("assertAdminSession authorization guard", () => {
  it("throws 401 UNAUTHORIZED when session is missing", () => {
    expect(() => assertAdminSession(null)).toThrowError(AdminAuthError);
    try {
      assertAdminSession(null);
    } catch (error) {
      expect(error).toMatchObject({ code: "UNAUTHORIZED", statusCode: 401 });
    }
  });

  it("throws 403 FORBIDDEN for authenticated non-admin users", () => {
    const nonAdminSession = {
      user: { id: "u1", email: "user@example.com", role: "user" },
      session: { id: "s1", userId: "u1", token: "t1", expiresAt: new Date(Date.now() + 60_000) },
    } as never;

    try {
      assertAdminSession(nonAdminSession);
      expect.unreachable("Expected non-admin user to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(AdminAuthError);
      expect(error).toMatchObject({ code: "FORBIDDEN", statusCode: 403 });
    }
  });

  it("allows authenticated users with role 'admin'", () => {
    const adminSession = {
      user: { id: "a1", email: "admin@example.com", role: "admin" },
      session: { id: "s1", userId: "a1", token: "t1", expiresAt: new Date(Date.now() + 60_000) },
    } as never;

    expect(assertAdminSession(adminSession)).toBe(adminSession);
    vi.restoreAllMocks();
  });
});
