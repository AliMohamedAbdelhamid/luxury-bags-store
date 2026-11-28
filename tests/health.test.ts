import { beforeEach, describe, expect, it, vi } from "vitest";
import { evaluateHealth } from "@/lib/health";

const getCloudflareContextMock = vi.fn();

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: getCloudflareContextMock,
}));

describe("evaluateHealth", () => {
  it("reports application and database ok with HTTP 200 when D1 succeeds", async () => {
    const { statusCode, report } = await evaluateHealth(async () => {});

    expect(statusCode).toBe(200);
    expect(report.status).toBe("ok");
    expect(report.checks.application.status).toBe("ok");
    expect(report.checks.database.status).toBe("ok");
  });

  it("distinguishes application ok from database error with HTTP 503 when D1 fails", async () => {
    const { statusCode, report } = await evaluateHealth(async () => {
      throw new Error("Simulated local D1 outage with secret=should-not-leak");
    });

    expect(statusCode).toBe(503);
    expect(report.status).toBe("degraded");
    expect(report.checks.application.status).toBe("ok");
    expect(report.checks.database.status).toBe("error");
    expect(report.checks.database.message).not.toContain("should-not-leak");
  });
});

describe("GET /api/health route", () => {
  beforeEach(() => {
    getCloudflareContextMock.mockReset();
  });

  it("returns 200, Cache-Control: no-store, and ok status when D1 query succeeds", async () => {
    const stmt: Record<string, unknown> = {
      raw: vi.fn(async () => [[0]]),
      all: vi.fn(async () => ({ results: [{ value: 0 }], success: true })),
      first: vi.fn(async () => ({ value: 0 })),
      run: vi.fn(async () => ({ success: true, meta: {} })),
    };
    stmt.bind = vi.fn(() => stmt);
    const fakeD1 = {
      prepare: vi.fn(() => stmt),
    };
    getCloudflareContextMock.mockResolvedValue({ env: { DB: fakeD1 } });

    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    const body = (await response.json()) as {
      status: string;
      checks: {
        application: { status: string; runtime: string };
        database: { status: string; message: string };
      };
      timestamp: string;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(body.status).toBe("ok");
    expect(body.checks.application.status).toBe("ok");
    expect(body.checks.database.status).toBe("ok");
    expect(body.timestamp).toBeTruthy();
  });

  it("returns 503 and Cache-Control: no-store without leaking errors when D1 binding is missing", async () => {
    getCloudflareContextMock.mockResolvedValue({ env: {} });

    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    const body = (await response.json()) as {
      status: string;
      checks: {
        application: { status: string };
        database: { status: string; message: string };
      };
    };

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(body.status).toBe("degraded");
    expect(body.checks.application.status).toBe("ok");
    expect(body.checks.database).toEqual({
      status: "error",
      message: "D1 database check failed.",
    });
  });
});
