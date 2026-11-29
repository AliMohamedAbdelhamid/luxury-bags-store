import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ensureLocalDevVars } from "@/lib/auth/local-dev-vars";

describe("ensureLocalDevVars", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("creates .dev.vars with a strong random secret and target baseUrl when missing", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "devvars-"));
    tempDirs.push(dir);

    const res = ensureLocalDevVars({
      rootDir: dir,
      baseUrl: "http://127.0.0.1:8789",
    });

    expect(res.created).toBe(true);
    expect(res.updatedSecret).toBe(true);
    expect(res.updatedBaseUrl).toBe(true);
    expect(res.baseUrl).toBe("http://127.0.0.1:8789");

    const written = readFileSync(path.join(dir, ".dev.vars"), "utf8");
    const secretLine = written
      .split("\n")
      .find((line) => line.startsWith("BETTER_AUTH_SECRET="));
    const secretVal = secretLine?.split("=").slice(1).join("=") ?? "";
    expect(secretVal.length).toBeGreaterThanOrEqual(32);
    expect(written).toContain("BETTER_AUTH_URL=http://127.0.0.1:8789");
  });

  it("preserves existing valid BETTER_AUTH_SECRET when updating BETTER_AUTH_URL", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "devvars-"));
    tempDirs.push(dir);

    const existingSecret = "existing-valid-random-secret-key-at-least-32-chars";
    writeFileSync(
      path.join(dir, ".dev.vars"),
      `BETTER_AUTH_SECRET=${existingSecret}\nBETTER_AUTH_URL=http://127.0.0.1:8787\n`,
    );

    const res = ensureLocalDevVars({
      rootDir: dir,
      baseUrl: "http://127.0.0.1:8790",
    });

    expect(res.created).toBe(false);
    expect(res.updatedSecret).toBe(false);
    expect(res.updatedBaseUrl).toBe(true);

    const written = readFileSync(path.join(dir, ".dev.vars"), "utf8");
    expect(written).toContain(`BETTER_AUTH_SECRET=${existingSecret}`);
    expect(written).toContain("BETTER_AUTH_URL=http://127.0.0.1:8790");
  });
});
