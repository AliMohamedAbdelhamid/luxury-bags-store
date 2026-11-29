import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MIN_AUTH_SECRET_LENGTH } from "./constants";

export interface EnsureLocalDevVarsResult {
  filePath: string;
  created: boolean;
  updatedSecret: boolean;
  updatedBaseUrl: boolean;
  baseUrl: string;
}

const DEFAULT_PLACEHOLDER_VARS: Record<string, string> = {
  IMAGEKIT_URL_ENDPOINT: "https://ik.imagekit.io/your_imagekit_id",
  IMAGEKIT_PUBLIC_KEY: "public_placeholder_key",
  IMAGEKIT_UPLOAD_FOLDER: "/luxury-bags-store/dev",
  IMAGEKIT_PRIVATE_KEY: "private_placeholder_key",
};

function parseEnvLines(raw: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    map.set(key, value);
  }
  return map;
}

/**
 * Ensures local `.dev.vars` has a strong `BETTER_AUTH_SECRET` (>= 32 chars) and
 * matching `BETTER_AUTH_URL` without overwriting existing valid secrets.
 */
export function ensureLocalDevVars(options?: {
  rootDir?: string;
  baseUrl?: string;
}): EnsureLocalDevVarsResult {
  const rootDir = options?.rootDir ?? process.cwd();
  const filePath = path.join(rootDir, ".dev.vars");
  const targetBaseUrl = (options?.baseUrl ?? "http://127.0.0.1:8787").replace(
    /\/+$/,
    "",
  );

  const fileExists = existsSync(filePath);
  const existingMap = fileExists
    ? parseEnvLines(readFileSync(filePath, "utf8"))
    : new Map<string, string>();

  let updatedSecret = false;
  let updatedBaseUrl = false;

  for (const [key, fallback] of Object.entries(DEFAULT_PLACEHOLDER_VARS)) {
    if (!existingMap.has(key)) {
      existingMap.set(key, fallback);
    }
  }

  const currentSecret = existingMap.get("BETTER_AUTH_SECRET")?.trim() ?? "";
  if (
    currentSecret.length < MIN_AUTH_SECRET_LENGTH ||
    currentSecret.startsWith("replace_with_")
  ) {
    existingMap.set("BETTER_AUTH_SECRET", randomBytes(32).toString("base64"));
    updatedSecret = true;
  }

  const currentUrl = existingMap.get("BETTER_AUTH_URL")?.trim() ?? "";
  if (
    !currentUrl ||
    (options?.baseUrl && currentUrl.replace(/\/+$/, "") !== targetBaseUrl)
  ) {
    existingMap.set("BETTER_AUTH_URL", targetBaseUrl);
    updatedBaseUrl = true;
  }

  if (!fileExists || updatedSecret || updatedBaseUrl) {
    const serialized = `${Array.from(existingMap.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("\n")}\n`;
    writeFileSync(filePath, serialized, { mode: 0o600 });
  }

  return {
    filePath,
    created: !fileExists,
    updatedSecret,
    updatedBaseUrl,
    baseUrl: existingMap.get("BETTER_AUTH_URL") ?? targetBaseUrl,
  };
}
