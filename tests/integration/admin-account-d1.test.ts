import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "@/db";
import { account, rateLimit, session, user } from "@/db/schema/auth";
import { createAuth } from "@/lib/auth/config";
import { EmailDeliveryConfigurationError } from "@/lib/auth/email-delivery";
import { provisionAdminUser } from "@/lib/auth/provision-admin";
import { createIsolatedD1Proxy } from "./d1-isolated";

const TEST_SECRET = "test-only-better-auth-secret-key-at-least-32-chars";
const TEST_BASE_URL = "https://luxury-bags-store.example.workers.dev";

let activeProxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;
const mockDeliveryEnv: {
  EMAIL_WEBHOOK_URL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
} = {};

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({
    env: {
      DB: activeProxy.env.DB,
      BETTER_AUTH_SECRET: TEST_SECRET,
      BETTER_AUTH_URL: TEST_BASE_URL,
      ...mockDeliveryEnv,
    },
  }),
}));

function extractCookieHeader(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader
    .split(/,(?=\s*[^;,\s]+=[^;,]+)/)
    .map((part) => part.split(";", 1)[0]?.trim() ?? "")
    .filter(Boolean)
    .join("; ");
}

async function signInAndGetCookie(
  auth: ReturnType<typeof createAuth>,
  email: string,
  password: string,
  ip = "203.0.113.50",
): Promise<{ status: number; cookie: string }> {
  const res = await auth.handler(
    new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: TEST_BASE_URL,
        "cf-connecting-ip": ip,
      },
      body: JSON.stringify({ email, password }),
    }),
  );
  return {
    status: res.status,
    cookie: extractCookieHeader(res.headers.get("set-cookie")),
  };
}

describe("Admin Account & Security D1 integration flows", () => {
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    activeProxy = await createIsolatedD1Proxy();
  });

  afterEach(async () => {
    const db = createDb(activeProxy.env.DB);
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds)).run().catch(() => {});
      createdUserIds.length = 0;
    }
    await db.delete(rateLimit).run().catch(() => {});
  });

  afterAll(async () => {
    await activeProxy.dispose();
  });

  it("enforces admin role/CSRF guards, rejects wrong current password, changes password with Better Auth, and revokes stale sessions", async () => {
    const { POST: changePasswordRoute } = await import(
      "@/app/api/admin/account/password/route"
    );
    const db = createDb(activeProxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const adminEmail = `acc-admin-${suffix}@test.local`;
    const initialPassword = `Init!StrongPass-${suffix}`;
    const updatedPassword = `Next!StrongPass-${suffix}`;

    const provisioned = await provisionAdminUser(activeProxy.env.DB, {
      email: adminEmail,
      name: "Account Admin",
      password: initialPassword,
    });
    createdUserIds.push(provisioned.userId);

    // Non-admin user fixture for 403 boundary check
    const nonAdminId = `acc-user-${suffix}`;
    createdUserIds.push(nonAdminId);
    const nonAdminEmail = `acc-user-${suffix}@test.local`;
    const nonAdminPass = `User!StrongPass-${suffix}`;
    await db
      .insert(user)
      .values({
        id: nonAdminId,
        name: "Viewer",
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
        password: await hashPassword(nonAdminPass),
      })
      .run();

    const auth = createAuth(
      {
        DB: activeProxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      { enableNextCookies: false },
    );

    // 1. Unauthenticated request -> 401
    const unauthRes = await changePasswordRoute(
      new Request(`${TEST_BASE_URL}/api/admin/account/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: TEST_BASE_URL },
        body: JSON.stringify({
          currentPassword: initialPassword,
          newPassword: updatedPassword,
          confirmPassword: updatedPassword,
        }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    // 2. Non-admin session -> 403 FORBIDDEN
    const nonAdminLogin = await signInAndGetCookie(
      auth,
      nonAdminEmail,
      nonAdminPass,
      "203.0.113.51",
    );
    expect(nonAdminLogin.status).toBe(200);
    const forbiddenRes = await changePasswordRoute(
      new Request(`${TEST_BASE_URL}/api/admin/account/password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          Cookie: nonAdminLogin.cookie,
        },
        body: JSON.stringify({
          currentPassword: nonAdminPass,
          newPassword: updatedPassword,
          confirmPassword: updatedPassword,
        }),
      }),
    );
    expect(forbiddenRes.status).toBe(403);

    // Sign in two separate admin sessions so we can verify revokeOtherSessions
    const primaryLogin = await signInAndGetCookie(
      auth,
      adminEmail,
      initialPassword,
      "203.0.113.52",
    );
    const secondaryLogin = await signInAndGetCookie(
      auth,
      adminEmail,
      initialPassword,
      "203.0.113.53",
    );
    expect(primaryLogin.status).toBe(200);
    expect(secondaryLogin.status).toBe(200);

    // 3. Cross-origin CSRF rejection -> 403
    const csrfRejected = await changePasswordRoute(
      new Request(`${TEST_BASE_URL}/api/admin/account/password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.attacker.test",
          Cookie: primaryLogin.cookie,
        },
        body: JSON.stringify({
          currentPassword: initialPassword,
          newPassword: updatedPassword,
          confirmPassword: updatedPassword,
        }),
      }),
    );
    expect(csrfRejected.status).toBe(403);

    // 4. Invalid current password -> 400 and password hash in D1 remains unchanged
    const accountBefore = await db
      .select()
      .from(account)
      .where(eq(account.userId, provisioned.userId))
      .get();

    const wrongCurrentRes = await changePasswordRoute(
      new Request(`${TEST_BASE_URL}/api/admin/account/password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          Cookie: primaryLogin.cookie,
          "cf-connecting-ip": "203.0.113.54",
        },
        body: JSON.stringify({
          currentPassword: "Wrong!CurrentPassword99",
          newPassword: updatedPassword,
          confirmPassword: updatedPassword,
          revokeOtherSessions: true,
        }),
      }),
    );
    expect(wrongCurrentRes.status).toBe(400);
    const wrongCurrentBody = (await wrongCurrentRes.json()) as {
      code?: string;
      fieldErrors?: Record<string, string>;
    };
    expect(wrongCurrentBody.code).toBe("INVALID_PASSWORD");
    expect(wrongCurrentBody.fieldErrors?.currentPassword).toBeTruthy();

    const accountAfterWrong = await db
      .select()
      .from(account)
      .where(eq(account.userId, provisioned.userId))
      .get();
    expect(accountAfterWrong?.password).toBe(accountBefore?.password);

    // 5. Valid current password + strong new password succeeds, hashes properly, rotates session
    const successRes = await changePasswordRoute(
      new Request(`${TEST_BASE_URL}/api/admin/account/password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          Cookie: primaryLogin.cookie,
          "cf-connecting-ip": "203.0.113.55",
        },
        body: JSON.stringify({
          currentPassword: initialPassword,
          newPassword: updatedPassword,
          confirmPassword: updatedPassword,
          revokeOtherSessions: true,
        }),
      }),
    );
    expect(successRes.status).toBe(200);
    expect(successRes.headers.get("cache-control")).toBe("no-store");
    const rotatedCookie = extractCookieHeader(successRes.headers.get("set-cookie"));
    expect(rotatedCookie).not.toBe("");

    // Stored password is salted hash, never plaintext
    const accountAfterChange = await db
      .select()
      .from(account)
      .where(eq(account.userId, provisioned.userId))
      .get();
    expect(accountAfterChange?.password).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(accountAfterChange?.password).not.toContain(updatedPassword);

    // Secondary session was revoked in D1
    const activeSessions = await db
      .select()
      .from(session)
      .where(eq(session.userId, provisioned.userId))
      .all();
    expect(activeSessions).toHaveLength(1);

    const secondarySessionCheck = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, {
        method: "GET",
        headers: { Cookie: secondaryLogin.cookie },
      }),
    );
    expect(await secondarySessionCheck.json()).toBeNull();

    // Old password can no longer sign in; new password works cleanly
    const oldLogin = await signInAndGetCookie(
      auth,
      adminEmail,
      initialPassword,
      "203.0.113.56",
    );
    expect(oldLogin.status).toBe(401);

    const newLogin = await signInAndGetCookie(
      auth,
      adminEmail,
      updatedPassword,
      "203.0.113.57",
    );
    expect(newLogin.status).toBe(200);
  });

  it("enforces email-change verification: fails closed if unconfigured, keeps email unchanged until verified, rejects bad tokens, and updates on verification", async () => {
    const { POST: changeEmailRoute } = await import(
      "@/app/api/admin/account/email/route"
    );
    const db = createDb(activeProxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const originalEmail = `email-orig-${suffix}@test.local`;
    const newEmail = `email-next-${suffix}@test.local`;
    const adminPassword = `Str0ng!EmailPass-${suffix}`;

    // Provision admin, then explicitly test even starting with emailVerified=false
    // to confirm `updateEmailWithoutVerification: false` never bypasses verification.
    const provisioned = await provisionAdminUser(activeProxy.env.DB, {
      email: originalEmail,
      name: "Email Admin",
      password: adminPassword,
    });
    createdUserIds.push(provisioned.userId);
    await db
      .update(user)
      .set({ emailVerified: false })
      .where(eq(user.id, provisioned.userId))
      .run();

    let capturedUrl = "";
    const auth = createAuth(
      {
        DB: activeProxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      {
        enableNextCookies: false,
        sendVerificationEmail: async ({ url }) => {
          capturedUrl = url;
        },
      },
    );

    const login = await signInAndGetCookie(
      auth,
      originalEmail,
      adminPassword,
      "203.0.113.60",
    );
    expect(login.status).toBe(200);

    // 1. Admin API route fails closed (503) when no outbound email delivery is configured
    delete mockDeliveryEnv.EMAIL_WEBHOOK_URL;
    delete mockDeliveryEnv.RESEND_API_KEY;
    delete mockDeliveryEnv.EMAIL_FROM;

    const unconfiguredRouteRes = await changeEmailRoute(
      new Request(`${TEST_BASE_URL}/api/admin/account/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          Cookie: login.cookie,
        },
        body: JSON.stringify({ newEmail }),
      }),
    );
    expect(unconfiguredRouteRes.status).toBe(503);
    const unconfiguredBody = (await unconfiguredRouteRes.json()) as {
      code?: string;
    };
    expect(unconfiguredBody.code).toBe("EMAIL_DELIVERY_NOT_CONFIGURED");

    // Same fail-closed check inside Better Auth config itself when no delivery config is present
    let deliveredErr: unknown = null;
    const unconfiguredAuth = createAuth(
      {
        DB: activeProxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      {
        enableNextCookies: false,
        onVerificationDeliveryError: (err) => {
          deliveredErr = err;
        },
      },
    );
    await unconfiguredAuth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/change-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          Cookie: login.cookie,
        },
        body: JSON.stringify({
          newEmail,
          callbackURL: "/admin/account?emailUpdated=1",
        }),
      }),
    );
    expect(deliveredErr).toBeInstanceOf(EmailDeliveryConfigurationError);

    // 2. Configure webhook transport and invoke /api/admin/account/email route cleanly
    mockDeliveryEnv.EMAIL_WEBHOOK_URL = "https://email-bridge.test.local/send";
    const capturedPayloads: Array<{ to: string; verificationUrl: string }> = [];
    const fetchMock = vi.fn().mockImplementation(async (_input, init) => {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as {
        to: string;
        verificationUrl: string;
      };
      capturedPayloads.push(parsed);
      return new Response(JSON.stringify({ ok: true }), { status: 202 });
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      const requestChangeRes = await changeEmailRoute(
        new Request(`${TEST_BASE_URL}/api/admin/account/email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            Cookie: login.cookie,
            "cf-connecting-ip": "203.0.113.61",
          },
          body: JSON.stringify({ newEmail }),
        }),
      );
      expect(requestChangeRes.status).toBe(200);
      expect(capturedPayloads).toHaveLength(1);
      expect(capturedPayloads[0]?.to).toBe(newEmail);
      expect(capturedPayloads[0]?.verificationUrl).toContain("/api/auth/verify-email?token=");
      capturedUrl = capturedPayloads[0]!.verificationUrl;
    } finally {
      vi.unstubAllGlobals();
      delete mockDeliveryEnv.EMAIL_WEBHOOK_URL;
    }

    // 3. CRITICAL UNVERIFIED CASE: Before verification link is clicked, email is STILL unchanged
    const userBeforeVerify = await db
      .select()
      .from(user)
      .where(eq(user.id, provisioned.userId))
      .get();
    expect(userBeforeVerify?.email).toBe(originalEmail);

    const newEmailUnverifiedLogin = await signInAndGetCookie(
      auth,
      newEmail,
      adminPassword,
      "203.0.113.62",
    );
    expect(newEmailUnverifiedLogin.status).toBe(401);

    const originalStillWorks = await signInAndGetCookie(
      auth,
      originalEmail,
      adminPassword,
      "203.0.113.63",
    );
    expect(originalStillWorks.status).toBe(200);

    // 4. Tampered/invalid verification token does NOT change email
    const badVerifyRes = await auth.handler(
      new Request(
        `${TEST_BASE_URL}/api/auth/verify-email?token=tampered.invalid.token&callbackURL=${encodeURIComponent("/admin/account?emailUpdated=1")}`,
        {
          method: "GET",
          headers: { Cookie: login.cookie },
        },
      ),
    );
    expect(badVerifyRes.status).toBe(302);
    expect(badVerifyRes.headers.get("location")).toContain("error=INVALID_TOKEN");

    const userAfterBadToken = await db
      .select()
      .from(user)
      .where(eq(user.id, provisioned.userId))
      .get();
    expect(userAfterBadToken?.email).toBe(originalEmail);

    // 5. Clicking real verification link completes email change cleanly and redirects back to /admin/account
    const verifyRes = await auth.handler(
      new Request(capturedUrl, {
        method: "GET",
        headers: { Cookie: login.cookie },
      }),
    );
    expect(verifyRes.status).toBe(302);
    expect(verifyRes.headers.get("location")).toBe("/admin/account?emailUpdated=1");

    const userAfterVerify = await db
      .select()
      .from(user)
      .where(eq(user.id, provisioned.userId))
      .get();
    expect(userAfterVerify?.email).toBe(newEmail);

    // Old email no longer logs in; new email succeeds with existing password
    const oldEmailPostVerifyLogin = await signInAndGetCookie(
      auth,
      originalEmail,
      adminPassword,
      "203.0.113.64",
    );
    expect(oldEmailPostVerifyLogin.status).toBe(401);

    const newEmailPostVerifyLogin = await signInAndGetCookie(
      auth,
      newEmail,
      adminPassword,
      "203.0.113.65",
    );
    expect(newEmailPostVerifyLogin.status).toBe(200);

    // Reusing old verification token after email changed fails cleanly
    const replayVerifyRes = await auth.handler(
      new Request(capturedUrl, {
        method: "GET",
        headers: { Cookie: newEmailPostVerifyLogin.cookie },
      }),
    );
    expect(replayVerifyRes.status).toBe(302);
    expect(replayVerifyRes.headers.get("location")).toContain("error=INVALID_TOKEN");
  });
});
