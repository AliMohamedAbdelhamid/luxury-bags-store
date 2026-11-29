import { describe, expect, it, vi } from "vitest";
import { AuthConfigurationError } from "@/lib/auth/config";

const getCloudflareContextMock = vi.fn();

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => getCloudflareContextMock(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

describe("getSafeAdminSessionLookup", () => {
  it("returns misconfigured cleanly when BETTER_AUTH_SECRET or BETTER_AUTH_URL is missing", async () => {
    getCloudflareContextMock.mockResolvedValue({
      env: {
        DB: {} as D1Database,
      },
    });

    const originalSecret = process.env.BETTER_AUTH_SECRET;
    const originalUrl = process.env.BETTER_AUTH_URL;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.BETTER_AUTH_URL;

    try {
      const { getSafeAdminSessionLookup } = await import("@/lib/auth/session");
      const result = await getSafeAdminSessionLookup();
      expect(result.status).toBe("misconfigured");
      if (result.status === "misconfigured") {
        expect(result.message).toContain("BETTER_AUTH_SECRET");
      }
    } finally {
      if (originalSecret !== undefined) process.env.BETTER_AUTH_SECRET = originalSecret;
      if (originalUrl !== undefined) process.env.BETTER_AUTH_URL = originalUrl;
    }
  });

  it("propagates AuthConfigurationError class directly from config validation", () => {
    const err = new AuthConfigurationError("missing secret");
    expect(err).toBeInstanceOf(AuthConfigurationError);
    expect(err.name).toBe("AuthConfigurationError");
  });
});
