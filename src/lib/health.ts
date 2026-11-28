export interface HealthReport {
  status: "ok" | "degraded";
  checks: {
    application: {
      status: "ok";
      runtime: string;
    };
    database: {
      status: "ok" | "error";
      message: string;
    };
  };
  timestamp: string;
}

/**
 * Evaluates application runtime and database connectivity without exposing secrets.
 */
export async function evaluateHealth(
  checkDatabase: () => Promise<void>,
): Promise<{ statusCode: 200 | 503; report: HealthReport }> {
  const timestamp = new Date().toISOString();
  const runtime = typeof WebSocketPair !== "undefined" ? "cloudflare-worker" : "nodejs";

  try {
    await checkDatabase();
    return {
      statusCode: 200,
      report: {
        status: "ok",
        checks: {
          application: { status: "ok", runtime },
          database: { status: "ok", message: "D1 connection and schema check succeeded." },
        },
        timestamp,
      },
    };
  } catch {
    return {
      statusCode: 503,
      report: {
        status: "degraded",
        checks: {
          application: { status: "ok", runtime },
          database: { status: "error", message: "D1 database check failed." },
        },
        timestamp,
      },
    };
  }
}
