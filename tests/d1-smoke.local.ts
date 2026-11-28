import { describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { runD1SmokeTest } from "@/db/smoke";

describe("local Wrangler D1 smoke test", () => {
  it("executes insert, read, update, and delete on infra_checks via local D1 binding", async () => {
    const proxy = await getPlatformProxy<{ DB: D1Database }>({
      configPath: "./wrangler.jsonc",
    });

    try {
      expect(proxy.env.DB).toBeDefined();
      const result = await runD1SmokeTest(proxy.env.DB);
      expect(result).toMatchObject({
        ok: true,
        initialStatus: "created",
        updatedStatus: "verified",
        deletedConfirmed: true,
      });
      expect(result.insertedId).toBeGreaterThan(0);
    } finally {
      await proxy.dispose();
    }
  });
});
