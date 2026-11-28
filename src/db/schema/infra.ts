import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Minimal Milestone 1 verification table used for D1 migration
 * and health/smoke-test connectivity checks.
 */
export const infraChecks = sqliteTable("infra_checks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  checkKey: text("check_key").notNull(),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type InfraCheck = typeof infraChecks.$inferSelect;
export type NewInfraCheck = typeof infraChecks.$inferInsert;
