import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { getPlatformProxy } from "wrangler";

/**
 * Starts an isolated in-memory Wrangler D1 proxy (`persist: false`) with all
 * SQL migrations applied, keeping integration tests independent from the
 * developer's local `.wrangler/state/v3/d1` database and provisioned admin user.
 */
export async function createIsolatedD1Proxy() {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "./wrangler.jsonc",
    persist: false,
  });

  const migrationsDir = path.resolve(process.cwd(), "drizzle/migrations");
  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sqlContent = readFileSync(path.join(migrationsDir, file), "utf8");
    const statements = sqlContent
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await proxy.env.DB.prepare(statement).run();
    }
  }

  return proxy;
}
