import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { count } from "drizzle-orm";
import { createDb } from "@/db";
import { infraChecks } from "@/db/schema";
import { evaluateHealth } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const { statusCode, report } = await evaluateHealth(async () => {
    const { env } = await getCloudflareContext({ async: true });
    if (!env.DB) {
      throw new Error("Missing D1 binding.");
    }
    const db = createDb(env.DB);
    await db.select({ value: count() }).from(infraChecks).get();
  });

  return NextResponse.json(report, {
    status: statusCode,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
