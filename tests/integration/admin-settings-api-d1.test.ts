import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "@/db";
import { account, user } from "@/db/schema/auth";
import { createAuth } from "@/lib/auth/config";
import { ADMIN_MAX_UPLOAD_BYTES } from "@/lib/media/storage";
import { createIsolatedD1Proxy } from "./d1-isolated";

const TEST_SECRET = "test-only-better-auth-secret-key-at-least-32-chars";
const TEST_BASE_URL = "https://luxury-bags-store.example.workers.dev";

let activeProxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({
    env: {
      DB: activeProxy.env.DB,
      BETTER_AUTH_SECRET: TEST_SECRET,
      BETTER_AUTH_URL: TEST_BASE_URL,
      IMAGEKIT_URL_ENDPOINT: "https://ik.imagekit.io/demo-store",
      IMAGEKIT_PRIVATE_KEY: "test_private_key_not_real",
      IMAGEKIT_PUBLIC_KEY: "test_public_key_not_real",
      IMAGEKIT_UPLOAD_FOLDER: "/luxury-bags-store/test",
    },
  }),
}));

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

function extractCookieHeader(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader
    .split(/,(?=\s*[^;,\s]+=[^;,]+)/)
    .map((part) => part.split(";", 1)[0]?.trim() ?? "")
    .filter(Boolean)
    .join("; ");
}

describe("M4.5 admin settings & branding upload API route integration", () => {
  let adminCookie = "";
  let userCookie = "";
  let uploadSeq = 0;

  beforeAll(async () => {
    activeProxy = await createIsolatedD1Proxy();
    const db = createDb(activeProxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();
    const pass = `Str0ng!M45Pass-${suffix}`;
    const hashedPassword = await hashPassword(pass);

    const adminId = `m45-admin-${suffix}`;
    const nonAdminId = `m45-user-${suffix}`;
    const adminEmail = `m45-admin-${suffix}@test.local`;
    const userEmail = `m45-user-${suffix}@test.local`;

    await db
      .insert(user)
      .values([
        {
          id: adminId,
          name: "M45 Admin",
          email: adminEmail,
          emailVerified: true,
          role: "admin",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: nonAdminId,
          name: "M45 User",
          email: userEmail,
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
          id: `acc-m45-adm-${suffix}`,
          accountId: adminId,
          providerId: "credential",
          userId: adminId,
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `acc-m45-usr-${suffix}`,
          accountId: nonAdminId,
          providerId: "credential",
          userId: nonAdminId,
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    const auth = createAuth(
      {
        DB: activeProxy.env.DB,
        BETTER_AUTH_SECRET: TEST_SECRET,
        BETTER_AUTH_URL: TEST_BASE_URL,
      },
      { enableNextCookies: false },
    );

    const userRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "198.51.100.11",
        },
        body: JSON.stringify({ email: userEmail, password: pass }),
      }),
    );
    userCookie = extractCookieHeader(userRes.headers.get("set-cookie"));

    const adminRes = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "198.51.100.12",
        },
        body: JSON.stringify({ email: adminEmail, password: pass }),
      }),
    );
    adminCookie = extractCookieHeader(adminRes.headers.get("set-cookie"));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    await activeProxy.dispose();
  });

  it("enforces admin auth, supports defaults & partial PUT updates, validates media IDs, and uploads branding assets cleanly", async () => {
    const { GET: getSettings, PUT: putSettings } = await import(
      "@/app/api/admin/settings/route"
    );
    const { POST: postUpload } = await import("@/app/api/admin/media/upload/route");

    // 1. Reject unauthenticated GET, PUT, and branding upload
    const unauthGet = await getSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`),
    );
    expect(unauthGet.status).toBe(401);

    const unauthPut = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ storeSettings: { brandNameEn: "No Auth" } }),
      }),
    );
    expect(unauthPut.status).toBe(401);

    const unauthUpload = await postUpload(
      new Request(`${TEST_BASE_URL}/api/admin/media/upload`, { method: "POST" }),
    );
    expect(unauthUpload.status).toBe(401);

    // 2. Reject authenticated non-admin role cleanly (403)
    const userGet = await getSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        headers: { cookie: userCookie },
      }),
    );
    expect(userGet.status).toBe(403);

    const userPut = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: { cookie: userCookie, "content-type": "application/json" },
        body: JSON.stringify({ storeSettings: { brandNameEn: "Forbidden" } }),
      }),
    );
    expect(userPut.status).toBe(403);

    // 3. Admin GET with missing singleton rows returns safe fallback defaults
    const defaultGet = await getSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        headers: { cookie: adminCookie },
      }),
    );
    expect(defaultGet.status).toBe(200);
    expect(defaultGet.headers.get("cache-control")).toBe("no-store");
    expect(defaultGet.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(defaultGet.headers.get("x-content-type-options")).toBe("nosniff");
    const defaultBody = (await defaultGet.json()) as {
      storeSettings: { brandNameEn: string; currency: string; defaultLanguage: string };
      siteContent: { showBestSellers: boolean };
    };
    expect(defaultBody.storeSettings.currency).toBe("EGP");
    expect(defaultBody.storeSettings.defaultLanguage).toBe("en");
    expect(defaultBody.siteContent.showBestSellers).toBe(true);

    // 3b. Enforce strict same-origin CSRF validation on state-changing admin requests
    const missingOriginPut = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: { cookie: adminCookie, "content-type": "application/json" },
        body: JSON.stringify({ storeSettings: { brandNameEn: "No Origin" } }),
      }),
    );
    expect(missingOriginPut.status).toBe(403);

    const nullOriginPut = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: {
          cookie: adminCookie,
          origin: "null",
          "content-type": "application/json",
        },
        body: JSON.stringify({ storeSettings: { brandNameEn: "Null Origin" } }),
      }),
    );
    expect(nullOriginPut.status).toBe(403);

    const crossOriginPut = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: {
          cookie: adminCookie,
          origin: "https://evil.attacker.example",
          "content-type": "application/json",
        },
        body: JSON.stringify({ storeSettings: { brandNameEn: "Evil Origin" } }),
      }),
    );
    expect(crossOriginPut.status).toBe(403);

    const malformedOriginUpload = await postUpload(
      new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
        method: "POST",
        headers: { cookie: adminCookie, origin: "not a valid origin" },
      }),
    );
    expect(malformedOriginUpload.status).toBe(403);

    // 3c. Reject malformed, oversized, missing Content-Length streamed, and understated Content-Length uploads
    const malformedLengthRes = await postUpload(
      new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
        method: "POST",
        headers: {
          cookie: adminCookie,
          origin: TEST_BASE_URL,
          "content-type": "multipart/form-data; boundary=----auditboundary",
          "content-length": "not-a-number",
        },
        body: "abc",
      }),
    );
    expect(malformedLengthRes.status).toBe(400);

    const unbufferedHugeReq = new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: TEST_BASE_URL,
        "content-type": "multipart/form-data; boundary=----auditboundary",
        "content-length": String(ADMIN_MAX_UPLOAD_BYTES + 1024 * 1024),
      },
      body: "would-fail-if-parsed-as-multipart",
    });
    const formDataSpy = vi.spyOn(unbufferedHugeReq, "formData");
    const earlyContentLengthRes = await postUpload(unbufferedHugeReq);
    expect(earlyContentLengthRes.status).toBe(413);
    expect(formDataSpy).not.toHaveBeenCalled();

    const makeOversizedMultipartStream = (counter: { chunksEmitted: number }) => {
      const chunkSize = 1024 * 1024; // 1 MB chunks
      const totalChunksToEmit = 25; // Would emit 25 MB if not halted at 20 MB + 64 KB
      let sent = 0;
      return new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sent >= totalChunksToEmit) {
            controller.close();
            return;
          }
          counter.chunksEmitted += 1;
          sent += 1;
          controller.enqueue(new Uint8Array(chunkSize));
        },
      });
    };

    const missingLengthCounter = { chunksEmitted: 0 };
    const missingLengthOversizedReq = new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: TEST_BASE_URL,
        "content-type": "multipart/form-data; boundary=----auditboundary",
      },
      body: makeOversizedMultipartStream(missingLengthCounter),
      duplex: "half",
    } as RequestInit);
    const missingLengthOversizedRes = await postUpload(missingLengthOversizedReq);
    expect(missingLengthOversizedRes.status).toBe(413);
    expect(missingLengthCounter.chunksEmitted).toBeLessThan(25);

    const understatedCounter = { chunksEmitted: 0 };
    const understatedLengthReq = new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: TEST_BASE_URL,
        "content-type": "multipart/form-data; boundary=----auditboundary",
        "content-length": "128",
      },
      body: makeOversizedMultipartStream(understatedCounter),
      duplex: "half",
    } as RequestInit);
    const understatedLengthRes = await postUpload(understatedLengthReq);
    expect(understatedLengthRes.status).toBe(413);
    expect(understatedCounter.chunksEmitted).toBeLessThan(25);

    // 4. Mock ImageKit upstream fetch for branding upload & cleanup tests
    const uploadedFormFolders: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const target = String(input);
        if (target.startsWith("https://api.imagekit.io/v1/files/") && init?.method === "DELETE") {
          return new Response(null, { status: 204 });
        }
        uploadSeq += 1;
        if (init?.body instanceof FormData) {
          uploadedFormFolders.push(String(init.body.get("folder") ?? ""));
        }
        return new Response(
          JSON.stringify({
            fileId: `ik_api_${uploadSeq}`,
            name: `logo-${uploadSeq}.png`,
            url: `https://ik.imagekit.io/demo-store/branding/logo-${uploadSeq}.png`,
            filePath: `/branding/logo-${uploadSeq}.png`,
            size: PNG_BYTES.byteLength,
            width: 512,
            height: 512,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    // Reject unsupported folder & > 20 MB upload
    const badFolderForm = new FormData();
    badFolderForm.append("file", new File([PNG_BYTES], "bad.png", { type: "image/png" }));
    badFolderForm.append("folder", "invalid-folder");
    const badFolderRes = await postUpload(
      new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
        method: "POST",
        headers: { cookie: adminCookie, origin: TEST_BASE_URL },
        body: badFolderForm,
      }),
    );
    expect(badFolderRes.status).toBe(400);

    const oversizedForm = new FormData();
    oversizedForm.append(
      "file",
      new File([new Uint8Array(ADMIN_MAX_UPLOAD_BYTES + 1)], "huge.png", { type: "image/png" }),
    );
    oversizedForm.append("folder", "branding");
    const oversizedRes = await postUpload(
      new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
        method: "POST",
        headers: { cookie: adminCookie, origin: TEST_BASE_URL },
        body: oversizedForm,
      }),
    );
    expect(oversizedRes.status).toBe(400);

    // Upload branding asset cleanly with `folder=branding`
    const brandingForm = new FormData();
    brandingForm.append("file", new File([PNG_BYTES], "brand-logo.png", { type: "image/png" }));
    brandingForm.append("folder", "branding");
    brandingForm.append("altEn", "Brand Logo");
    const brandingRes = await postUpload(
      new Request(`${TEST_BASE_URL}/api/admin/media/upload`, {
        method: "POST",
        headers: { cookie: adminCookie, origin: TEST_BASE_URL },
        body: brandingForm,
      }),
    );
    expect(brandingRes.status).toBe(201);
    expect(uploadedFormFolders).toEqual(["/branding"]);
    const brandingJson = (await brandingRes.json()) as {
      mediaAsset: { id: string; url: string };
    };
    const logoId = brandingJson.mediaAsset.id;

    // 5. Reject malformed JSON, invalid URL, and nonexistent media ID cleanly on PUT
    const badJsonRes = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: {
          cookie: adminCookie,
          origin: TEST_BASE_URL,
          "content-type": "application/json",
        },
        body: "{bad-json",
      }),
    );
    expect(badJsonRes.status).toBe(400);

    const badMediaRes = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: {
          cookie: adminCookie,
          origin: TEST_BASE_URL,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          storeSettings: {
            brandNameEn: "Valid Name",
            faviconMediaId: "does-not-exist",
          },
        }),
      }),
    );
    expect(badMediaRes.status).toBe(400);

    // 6. Valid PUT saves full settings + hydrates media + exposes zero private keys
    const saveRes = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: {
          cookie: adminCookie,
          origin: TEST_BASE_URL,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          storeSettings: {
            brandNameEn: "Maison Noir",
            brandNameAr: "دار نوار",
            brandDescriptionEn: "Structured Egyptian luxury leather bags.",
            logoMediaId: logoId,
            whatsappNumber: "+20 100 123 4567",
            tiktokUrl: "https://www.tiktok.com/@maisonnoir",
            currency: "EGP",
          },
          siteContent: {
            heroTitleEn: "Quiet Craft",
            showInstagramGallery: false,
            homeSeoTitleEn: "Maison Noir Home SEO",
          },
        }),
      }),
    );
    expect(saveRes.status).toBe(200);
    const savedText = await saveRes.text();
    expect(savedText).not.toContain("test_private_key_not_real");
    expect(savedText).not.toContain(TEST_SECRET);

    const savedData = JSON.parse(savedText) as {
      storeSettings: {
        brandNameEn: string;
        whatsappNumber: string | null;
        logoMedia: { id: string } | null;
      };
      siteContent: {
        showInstagramGallery: boolean;
        homeSeoTitleEn: string | null;
      };
    };
    expect(savedData.storeSettings.brandNameEn).toBe("Maison Noir");
    expect(savedData.storeSettings.whatsappNumber).toBe("201001234567");
    expect(savedData.storeSettings.logoMedia?.id).toBe(logoId);
    expect(savedData.siteContent.showInstagramGallery).toBe(false);
    expect(savedData.siteContent.homeSeoTitleEn).toBe("Maison Noir Home SEO");

    // 7. Partial PUT updates currency & defaultLanguage without overwriting omitted fields
    const partialRes = await putSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        method: "PUT",
        headers: {
          cookie: adminCookie,
          origin: TEST_BASE_URL,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          storeSettings: {
            currency: "USD",
            defaultLanguage: "ar",
          },
        }),
      }),
    );
    expect(partialRes.status).toBe(200);

    // Re-read via GET to verify persistence & zero overwritten fields
    const persistedGet = await getSettings(
      new Request(`${TEST_BASE_URL}/api/admin/settings`, {
        headers: { cookie: adminCookie },
      }),
    );
    expect(persistedGet.status).toBe(200);
    const persisted = (await persistedGet.json()) as {
      storeSettings: {
        brandNameEn: string;
        brandDescriptionEn: string | null;
        currency: string;
        defaultLanguage: string;
        whatsappNumber: string | null;
        tiktokUrl: string | null;
        logoMediaId: string | null;
      };
      siteContent: {
        heroTitleEn: string | null;
        showInstagramGallery: boolean;
        homeSeoTitleEn: string | null;
      };
    };
    expect(persisted.storeSettings.currency).toBe("USD");
    expect(persisted.storeSettings.defaultLanguage).toBe("ar");
    expect(persisted.storeSettings.brandNameEn).toBe("Maison Noir");
    expect(persisted.storeSettings.brandDescriptionEn).toBe(
      "Structured Egyptian luxury leather bags.",
    );
    expect(persisted.storeSettings.whatsappNumber).toBe("201001234567");
    expect(persisted.storeSettings.tiktokUrl).toBe("https://www.tiktok.com/@maisonnoir");
    expect(persisted.storeSettings.logoMediaId).toBe(logoId);
    expect(persisted.siteContent.heroTitleEn).toBe("Quiet Craft");
    expect(persisted.siteContent.showInstagramGallery).toBe(false);
    expect(persisted.siteContent.homeSeoTitleEn).toBe("Maison Noir Home SEO");
  });
});
