import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { infraChecks } from "./schema";

export interface D1SmokeTestResult {
  ok: true;
  insertedId: number;
  initialStatus: string;
  updatedStatus: string;
  deletedConfirmed: boolean;
}

/**
 * Executes a real insert -> read -> update -> read -> delete -> verify cycle
 * against the D1 infra_checks table using Drizzle ORM.
 */
export async function runD1SmokeTest(d1: D1Database): Promise<D1SmokeTestResult> {
  const db = drizzle(d1, { schema: { infraChecks } });
  const now = new Date().toISOString();
  const checkKey = `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const inserted = await db
    .insert(infraChecks)
    .values({
      checkKey,
      status: "created",
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();

  if (!inserted) {
    throw new Error("D1 smoke test insert returned no record.");
  }

  const readBack = await db
    .select()
    .from(infraChecks)
    .where(eq(infraChecks.id, inserted.id))
    .get();

  if (!readBack || readBack.checkKey !== checkKey || readBack.status !== "created") {
    throw new Error("D1 smoke test failed to read back the inserted record.");
  }

  const updatedAt = new Date().toISOString();
  await db
    .update(infraChecks)
    .set({ status: "verified", updatedAt })
    .where(eq(infraChecks.id, inserted.id))
    .run();

  const updatedRecord = await db
    .select()
    .from(infraChecks)
    .where(eq(infraChecks.id, inserted.id))
    .get();

  if (!updatedRecord || updatedRecord.status !== "verified") {
    throw new Error("D1 smoke test failed to verify the updated record.");
  }

  await db.delete(infraChecks).where(eq(infraChecks.id, inserted.id)).run();

  const afterDelete = await db
    .select()
    .from(infraChecks)
    .where(eq(infraChecks.id, inserted.id))
    .get();

  if (afterDelete !== undefined) {
    throw new Error("D1 smoke test failed: record still exists after delete.");
  }

  return {
    ok: true,
    insertedId: inserted.id,
    initialStatus: readBack.status,
    updatedStatus: updatedRecord.status,
    deletedConfirmed: true,
  };
}
