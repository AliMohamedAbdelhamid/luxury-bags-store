import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import { account, rateLimit, user } from "@/db/schema/auth";
import { collections, products, productVariants } from "@/db/schema/catalog";
import { queryAdminOverviewData } from "@/lib/admin/overview";
import { resolveAdminAccess } from "@/lib/auth/admin-access";
import { createAuth } from "@/lib/auth/config";
import { setupLocalAdminAccount } from "@/lib/auth/provision-admin";
import { createIsolatedD1Proxy } from "./d1-isolated";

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

describe("M4.1 admin auth flow & overview D1 integration", () => {
  let proxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;
  const cleanupProductIds: string[] = [];
  const cleanupCollectionIds: string[] = [];
  const cleanupUserIds: string[] = [];

  beforeAll(async () => {
    proxy = await createIsolatedD1Proxy();
  });

  afterAll(async () => {
    const db = createDb(proxy.env.DB);
    if (cleanupProductIds.length > 0) {
      await db
        .delete(products)
        .where(inArray(products.id, cleanupProductIds))
        .run()
        .catch(() => {});
    }
    if (cleanupCollectionIds.length > 0) {
      await db
        .delete(collections)
        .where(inArray(collections.id, cleanupCollectionIds))
        .run()
        .catch(() => {});
    }
    if (cleanupUserIds.length > 0) {
      await db
        .delete(user)
        .where(inArray(user.id, cleanupUserIds))
        .run()
        .catch(() => {});
    }
    await db.delete(rateLimit).run().catch(() => {});
    await proxy.dispose();
  });

  it("computes real overview counts, low-stock active variants, and recent product updates from D1", async () => {
    const db = createDb(proxy.env.DB);
    const baseline = await queryAdminOverviewData(db);

    const suffix = randomUUID().slice(0, 8);
    const now = new Date();
    const draftProdId = `m41-draft-${suffix}`;
    const archivedProdId = `m41-arch-${suffix}`;
    const pubProdId = `m41-pub-${suffix}`;
    const visColId = `m41-vis-col-${suffix}`;
    const hiddenColId = `m41-hid-col-${suffix}`;
    cleanupProductIds.push(draftProdId, archivedProdId, pubProdId);
    cleanupCollectionIds.push(visColId, hiddenColId);

    await db
      .insert(collections)
      .values([
        {
          id: visColId,
          slug: visColId,
          nameEn: "M41 Visible Col",
          nameAr: "مجموعة مرئية",
          isVisible: true,
          sortOrder: 50,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: hiddenColId,
          slug: hiddenColId,
          nameEn: "M41 Hidden Col",
          nameAr: "مجموعة مخفية",
          isVisible: false,
          sortOrder: 51,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    await db
      .insert(products)
      .values([
        {
          id: pubProdId,
          slug: pubProdId,
          sku: `M41-PUB-${suffix}`,
          nameEn: "M41 Published Piece",
          nameAr: "قطعة منشورة",
          descriptionEn: "Desc",
          descriptionAr: "وصف",
          priceAmount: 6200,
          status: "published",
          availability: "in_stock",
          sortOrder: 10,
          publishedAt: now,
          createdAt: now,
          updatedAt: new Date(now.getTime() + 3000),
        },
        {
          id: draftProdId,
          slug: draftProdId,
          sku: `M41-DRF-${suffix}`,
          nameEn: "M41 Draft Piece",
          nameAr: "قطعة مسودة",
          descriptionEn: "Desc",
          descriptionAr: "وصف",
          priceAmount: 4100,
          status: "draft",
          availability: "in_stock",
          sortOrder: 11,
          createdAt: now,
          updatedAt: new Date(now.getTime() + 1000),
        },
        {
          id: archivedProdId,
          slug: archivedProdId,
          sku: `M41-ARC-${suffix}`,
          nameEn: "M41 Archived Piece",
          nameAr: "قطعة مؤرشفة",
          descriptionEn: "Desc",
          descriptionAr: "وصف",
          priceAmount: 3500,
          status: "archived",
          availability: "out_of_stock",
          sortOrder: 12,
          createdAt: now,
          updatedAt: new Date(now.getTime() + 2000),
        },
      ])
      .run();

    await db
      .insert(productVariants)
      .values([
        {
          id: `m41-var-low-${suffix}`,
          productId: pubProdId,
          colorNameEn: "Burgundy",
          colorNameAr: "عنابي",
          colorHex: "#4A292D",
          sku: `M41-VAR-LOW-${suffix}`,
          stockQuantity: 1,
          lowStockThreshold: 2,
          availability: "in_stock",
          isActive: true,
          sortOrder: 0,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `m41-var-oos-${suffix}`,
          productId: pubProdId,
          colorNameEn: "Black",
          colorNameAr: "أسود",
          colorHex: "#111111",
          sku: `M41-VAR-OOS-${suffix}`,
          stockQuantity: 0,
          lowStockThreshold: 2,
          availability: "out_of_stock",
          isActive: true,
          sortOrder: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `m41-var-mto-${suffix}`,
          productId: pubProdId,
          colorNameEn: "Camel MTO",
          colorNameAr: "جملي حسب الطلب",
          colorHex: "#B49A72",
          sku: `M41-VAR-MTO-${suffix}`,
          stockQuantity: 1,
          lowStockThreshold: 2,
          availability: "made_to_order",
          isActive: true,
          sortOrder: 2,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `m41-var-archprod-${suffix}`,
          productId: archivedProdId,
          colorNameEn: "Archived Low",
          colorNameAr: "مؤرشف",
          colorHex: "#24201E",
          sku: `M41-VAR-ARCH-${suffix}`,
          stockQuantity: 0,
          lowStockThreshold: 2,
          availability: "out_of_stock",
          isActive: true,
          sortOrder: 0,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `m41-var-inactive-${suffix}`,
          productId: pubProdId,
          colorNameEn: "Inactive Low",
          colorNameAr: "غير نشط",
          colorHex: "#795D50",
          sku: `M41-VAR-INACT-${suffix}`,
          stockQuantity: 0,
          lowStockThreshold: 2,
          availability: "out_of_stock",
          isActive: false,
          sortOrder: 3,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    const updated = await queryAdminOverviewData(db);

    expect(updated.counts.totalProducts).toBe(baseline.counts.totalProducts + 3);
    expect(updated.counts.publishedProducts).toBe(
      baseline.counts.publishedProducts + 1,
    );
    expect(updated.counts.draftProducts).toBe(baseline.counts.draftProducts + 1);
    expect(updated.counts.archivedProducts).toBe(
      baseline.counts.archivedProducts + 1,
    );
    expect(updated.counts.totalCollections).toBe(
      baseline.counts.totalCollections + 2,
    );
    expect(updated.counts.visibleCollections).toBe(
      baseline.counts.visibleCollections + 1,
    );
    expect(updated.counts.lowStockVariantsCount).toBe(
      baseline.counts.lowStockVariantsCount + 2,
    );

    expect(
      updated.lowStockVariants.some(
        (v) => v.variantId === `m41-var-low-${suffix}`,
      ),
    ).toBe(true);
    expect(
      updated.lowStockVariants.some(
        (v) => v.variantId === `m41-var-oos-${suffix}`,
      ),
    ).toBe(true);
    expect(
      updated.lowStockVariants.some(
        (v) => v.variantId === `m41-var-mto-${suffix}`,
      ),
    ).toBe(false);
    expect(
      updated.lowStockVariants.some(
        (v) => v.variantId === `m41-var-archprod-${suffix}`,
      ),
    ).toBe(false);
    expect(
      updated.lowStockVariants.some(
        (v) => v.variantId === `m41-var-inactive-${suffix}`,
      ),
    ).toBe(false);
    if (updated.counts.lowStockVariantsCount <= 10) {
      expect(updated.lowStockVariants.length).toBe(
        updated.counts.lowStockVariantsCount,
      );
    }
    expect(updated.recentProducts[0]?.id).toBe(pubProdId);
  });

  it("enforces login -> admin acceptance, non-admin forbidden rejection, and logout invalidation", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();

    const adminUserId = `m41-admin-${suffix}`;
    const nonAdminUserId = `m41-user-${suffix}`;
    const adminEmail = `m41-admin-${suffix}@test.local`;
    const nonAdminEmail = `m41-user-${suffix}@test.local`;
    const pass = `Str0ng!M41Pass-${suffix}`;
    cleanupUserIds.push(adminUserId, nonAdminUserId);

    const hashedPassword = await hashPassword(pass);

    await db
      .insert(user)
      .values([
        {
          id: adminUserId,
          name: "M41 Admin",
          email: adminEmail,
          emailVerified: true,
          role: "admin",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: nonAdminUserId,
          name: "M41 NonAdmin",
          email: nonAdminEmail,
          emailVerified: true,
          role: "user",
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    await db
      .insert(account)
      .values([
        {
          id: `acc-adm-${suffix}`,
          accountId: adminUserId,
          providerId: "credential",
          userId: adminUserId,
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `acc-usr-${suffix}`,
          accountId: nonAdminUserId,
          providerId: "credential",
          userId: nonAdminUserId,
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    const auth = createAuth(
      {
        DB: proxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      { enableNextCookies: false },
    );

    // Unauthenticated access rejected
    const unauthSession = await auth.api.getSession({
      headers: new Headers(),
    });
    expect(resolveAdminAccess(unauthSession)).toEqual({
      status: "unauthenticated",
    });

    // Authenticated non-admin resolves as forbidden
    const userSignIn = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": `198.51.100.${Math.floor(Math.random() * 200) + 1}`,
        },
        body: JSON.stringify({ email: nonAdminEmail, password: pass }),
      }),
    );
    expect(userSignIn.status).toBe(200);
    const userCookie = extractCookieHeader(userSignIn.headers.get("set-cookie"));
    const userSession = await auth.api.getSession({
      headers: new Headers({ cookie: userCookie }),
    });
    expect(resolveAdminAccess(userSession).status).toBe("forbidden");

    // Authenticated admin resolves as authorized and logout revokes session
    const adminSignIn = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": `198.51.101.${Math.floor(Math.random() * 200) + 1}`,
        },
        body: JSON.stringify({ email: adminEmail, password: pass }),
      }),
    );
    expect(adminSignIn.status).toBe(200);
    const adminCookie = extractCookieHeader(
      adminSignIn.headers.get("set-cookie"),
    );
    const adminSession = await auth.api.getSession({
      headers: new Headers({ cookie: adminCookie }),
    });
    expect(resolveAdminAccess(adminSession).status).toBe("authorized");

    const signOutRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          cookie: adminCookie,
          origin: TEST_BASE_URL,
        },
      }),
    );
    expect(signOutRes.status).toBe(200);

    const afterLogout = await auth.api.getSession({
      headers: new Headers({ cookie: adminCookie }),
    });
    expect(resolveAdminAccess(afterLogout)).toEqual({
      status: "unauthenticated",
    });
  });

  it("creates and safely updates local admin credentials via setupLocalAdminAccount while revoking prior sessions", async () => {
    const db = createDb(proxy.env.DB);
    const existingAdmins = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.role, "admin"))
      .all();

    // Ensure no conflicting admin exists in this isolated test before testing first-time setup.
    if (existingAdmins.length > 0) {
      await db.delete(user).where(inArray(user.id, existingAdmins.map((a) => a.id))).run();
    }

    const suffix = randomUUID().slice(0, 8);
    const email1 = `setup-a-${suffix}@test.local`;
    const pass1 = `Str0ng!SetupOne-${suffix}`;
    const email2 = `setup-b-${suffix}@test.local`;
    const pass2 = `Str0ng!SetupTwo-${suffix}`;

    const created = await setupLocalAdminAccount(proxy.env.DB, {
      email: email1,
      name: "Initial Admin",
      password: pass1,
    });
    cleanupUserIds.push(created.userId);
    expect(created.action).toBe("created");
    expect(created.email).toBe(email1);

    const auth = createAuth(
      {
        DB: proxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      { enableNextCookies: false },
    );

    const signIn1 = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": `198.51.102.${Math.floor(Math.random() * 200) + 1}`,
        },
        body: JSON.stringify({ email: email1, password: pass1 }),
      }),
    );
    expect(signIn1.status).toBe(200);
    const oldCookie = extractCookieHeader(signIn1.headers.get("set-cookie"));

    const updated = await setupLocalAdminAccount(proxy.env.DB, {
      email: email2,
      name: "Updated Admin",
      password: pass2,
    });
    expect(updated.action).toBe("updated");
    expect(updated.userId).toBe(created.userId);
    expect(updated.email).toBe(email2);

    // Prior session cookie must be invalidated upon credential rotation.
    const oldSession = await auth.api.getSession({
      headers: new Headers({ cookie: oldCookie }),
    });
    expect(resolveAdminAccess(oldSession)).toEqual({
      status: "unauthenticated",
    });

    // Old credentials fail; new credentials succeed.
    const staleAttempt = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": `198.51.103.${Math.floor(Math.random() * 200) + 1}`,
        },
        body: JSON.stringify({ email: email2, password: pass1 }),
      }),
    );
    expect(staleAttempt.status).toBe(401);

    const freshAttempt = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": `198.51.104.${Math.floor(Math.random() * 200) + 1}`,
        },
        body: JSON.stringify({ email: email2, password: pass2 }),
      }),
    );
    expect(freshAttempt.status).toBe(200);
  });
});
