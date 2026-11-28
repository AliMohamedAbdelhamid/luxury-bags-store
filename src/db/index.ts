import { cache } from "react";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export type AppDatabase = ReturnType<typeof createDb>;

/**
 * Creates a Drizzle ORM client bound to a Cloudflare D1 database instance.
 */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

/**
 * Resolves the request-scoped Cloudflare D1 binding through OpenNext.
 */
export const getDb = cache(async (): Promise<AppDatabase> => {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.DB) {
    throw new Error("Cloudflare D1 binding 'DB' is not configured.");
  }
  return createDb(env.DB);
});
