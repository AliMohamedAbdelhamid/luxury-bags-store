import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createDb } from "@/db";
import { account, rateLimit, session, user } from "@/db/schema/auth";
import { hashPassword } from "better-auth/crypto";
import { createAuth } from "@/lib/auth/config";
import { provisionAdminUser } from "@/lib/auth/provision-admin";
import { AdminAuthError, assertAdminSession } from "@/lib/auth/session";

const TEST_SECRET = "test-only-better-auth-secret-key-at-least-32-chars";
const TEST_BASE_URL = "https://luxury-bags-store.example.workers.dev";

function extractCookieHeader(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader
    .split(/,(?=\s*[^;,\s]+=[^;,]+)/)
    .map((part) => part.split(";", 1)[0]?.trim() ?? "")
    .filter(Boolean)
    .join("; ");
}

describe("Better Auth + local D1 integration security tests", () => {
  let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    proxy = await getPlatformProxy<{ DB: D1Database }>({
      configPath: "./wrangler.jsonc",
    });
  });

  afterAll(async () => {
    const db = createDb(proxy.env.DB);
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds)).run().catch(() => {});
    }
    await db.delete(rateLimit).run().catch(() => {});
    await proxy.dispose();
  });

  it("provisions admin securely, blocks public registration, handles login/cookies/logout/rate-limit, and enforces role authz", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const adminEmail = `admin-${suffix}@test.local`;
    const adminPassword = `Str0ng!AdminPass-${suffix}`;
    const nonAdminEmail = `viewer-${suffix}@test.local`;
    const nonAdminPassword = `Str0ng!ViewerPass-${suffix}`;

    // 1. Weak admin password is rejected
    await expect(
      provisionAdminUser(proxy.env.DB, {
        email: adminEmail,
        name: "Admin",
        password: "short",
      }),
    ).rejects.toThrow();

    // 2. Provision initial admin user cleanly (stored hashed, not plaintext)
    const provisioned = await provisionAdminUser(proxy.env.DB, {
      email: adminEmail,
      name: "Store Admin",
      password: adminPassword,
    });
    createdUserIds.push(provisioned.userId);
    expect(provisioned.created).toBe(true);
    expect(provisioned.role).toBe("admin");

    const storedAccount = await db
      .select()
      .from(account)
      .where(eq(account.userId, provisioned.userId))
      .get();
    expect(storedAccount?.password).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(storedAccount?.password?.startsWith("scrypt$")).toBe(false);
    expect(storedAccount?.password).not.toContain(adminPassword);

    // Refuses creating a second distinct admin automatically
    await expect(
      provisionAdminUser(proxy.env.DB, {
        email: `second-admin-${suffix}@test.local`,
        name: "Second Admin",
        password: adminPassword,
      }),
    ).rejects.toThrow();

    const auth = createAuth(
      {
        DB: proxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      { enableNextCookies: false },
    );

    // 3. Public registration endpoint is disabled
    const signUpRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
        },
        body: JSON.stringify({
          email: `attacker-${suffix}@test.local`,
          password: adminPassword,
          name: "Attacker",
        }),
      }),
    );
    expect(signUpRes.status).toBeGreaterThanOrEqual(400);
    const attackerRow = await db
      .select()
      .from(user)
      .where(eq(user.email, `attacker-${suffix}@test.local`))
      .get();
    expect(attackerRow).toBeUndefined();

    // 4. Unauthenticated session check returns null & assertAdminSession rejects (401)
    const unauthSessionRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, { method: "GET" }),
    );
    expect(unauthSessionRes.status).toBe(200);
    expect(await unauthSessionRes.json()).toBeNull();
    expect(() => assertAdminSession(null)).toThrowError(AdminAuthError);

    // 5. Invalid credentials fail (401) without setting a session cookie
    const badLoginRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          "cf-connecting-ip": "203.0.113.10",
        },
        body: JSON.stringify({
          email: adminEmail,
          password: "WrongPassword123!",
        }),
      }),
    );
    expect(badLoginRes.status).toBe(401);
    expect(badLoginRes.headers.get("set-cookie")).toBeNull();

    // 6. Valid admin login succeeds and sets secure HttpOnly SameSite=Lax Path=/ cookie
    const loginRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          "cf-connecting-ip": "203.0.113.11",
        },
        body: JSON.stringify({
          email: adminEmail,
          password: adminPassword,
        }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie");
    expect(setCookie).toBeTruthy();
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toContain("Secure");

    const cookieHeader = extractCookieHeader(setCookie);
    expect(cookieHeader).not.toBe("");

    // 7. Session validation succeeds and passes requireAdmin/assertAdminSession
    const sessionRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, {
        method: "GET",
        headers: { Cookie: cookieHeader },
      }),
    );
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as {
      user: { id: string; email: string; role: string };
      session: { id: string; token: string };
    };
    expect(sessionBody.user.email).toBe(adminEmail);
    expect(sessionBody.user.role).toBe("admin");
    expect(() => assertAdminSession(sessionBody as never)).not.toThrow();

    // 8. Non-admin authenticated user is rejected with 403 FORBIDDEN
    const nonAdminId = randomUUID();
    createdUserIds.push(nonAdminId);
    await db
      .insert(user)
      .values({
        id: nonAdminId,
        name: "Non Admin",
        email: nonAdminEmail,
        emailVerified: true,
        role: "user",
      })
      .run();
    await db
      .insert(account)
      .values({
        id: randomUUID(),
        accountId: nonAdminId,
        providerId: "credential",
        userId: nonAdminId,
        password: await hashPassword(nonAdminPassword),
      })
      .run();

    const nonAdminLogin = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          "cf-connecting-ip": "203.0.113.12",
        },
        body: JSON.stringify({
          email: nonAdminEmail,
          password: nonAdminPassword,
        }),
      }),
    );
    expect(nonAdminLogin.status).toBe(200);
    const nonAdminCookie = extractCookieHeader(nonAdminLogin.headers.get("set-cookie"));
    const nonAdminSessionRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, {
        method: "GET",
        headers: { Cookie: nonAdminCookie },
      }),
    );
    const nonAdminSessionBody = await nonAdminSessionRes.json();
    try {
      assertAdminSession(nonAdminSessionBody as never);
      expect.unreachable("Expected non-admin user to receive 403 FORBIDDEN");
    } catch (error) {
      expect(error).toBeInstanceOf(AdminAuthError);
      expect(error).toMatchObject({ code: "FORBIDDEN", statusCode: 403 });
    }

    // 9. Logout invalidates the session in D1 and clears cookie
    const logoutRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          Cookie: cookieHeader,
          Origin: TEST_BASE_URL,
        },
      }),
    );
    expect(logoutRes.status).toBe(200);

    const dbSessionsAfterLogout = await db
      .select()
      .from(session)
      .where(eq(session.userId, provisioned.userId))
      .all();
    expect(dbSessionsAfterLogout).toHaveLength(0);

    const postLogoutSessionRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, {
        method: "GET",
        headers: { Cookie: cookieHeader },
      }),
    );
    expect(await postLogoutSessionRes.json()).toBeNull();

    // 10. Rate limiting enforced in D1 rate_limit table after 5 login attempts from same IP
    const rateLimitedIp = "203.0.113.99";
    let got429 = false;
    for (let attempt = 0; attempt < 6; attempt++) {
      const attemptRes = await auth.handler(
        new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            "cf-connecting-ip": rateLimitedIp,
          },
          body: JSON.stringify({
            email: adminEmail,
            password: "WrongPassword123!",
          }),
        }),
      );
      if (attemptRes.status === 429) {
        got429 = true;
        break;
      }
    }
    expect(got429).toBe(true);
  });
});
