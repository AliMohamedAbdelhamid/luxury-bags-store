import { createInterface } from "node:readline/promises";
import { getPlatformProxy } from "wrangler";
import {
  MAX_ADMIN_PASSWORD_LENGTH,
  MIN_ADMIN_PASSWORD_LENGTH,
} from "../src/lib/auth/constants";
import { ensureLocalDevVars } from "../src/lib/auth/local-dev-vars";
import { setupLocalAdminAccount } from "../src/lib/auth/provision-admin";

async function promptHiddenPassword(label: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error(
      "Interactive hidden password entry requires a TTY terminal. Use `npm run admin:setup:local` in an interactive terminal.",
    );
  }

  process.stdout.write(label);

  return new Promise<string>((resolve, reject) => {
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    let buffer = "";

    const cleanup = () => {
      stdin.removeListener("data", onData);
      if (typeof stdin.setRawMode === "function") {
        stdin.setRawMode(Boolean(wasRaw));
      }
      stdin.pause();
    };

    const onData = (chunk: Buffer | string) => {
      const text = chunk.toString("utf8");
      for (const ch of text) {
        if (ch === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Setup cancelled."));
          return;
        }
        if (ch === "\r" || ch === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(buffer);
          return;
        }
        if (ch === "\u0008" || ch === "\u007f") {
          if (buffer.length > 0) {
            buffer = buffer.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (ch >= " ") {
          buffer += ch;
          process.stdout.write("*");
        }
      }
    };

    if (typeof stdin.setRawMode === "function") {
      stdin.setRawMode(true);
    }
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  console.log("=== Local Administrator Credential Setup ===");
  console.log(
    "This configures your local Wrangler D1 administrator login and ensures local .dev.vars runtime config is ready.\n",
  );

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let email = "";
  let name = "";
  try {
    email = (await rl.question("Admin email: ")).trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Please enter a valid email address.");
    }

    const rawName = (
      await rl.question("Admin display name [Store Administrator]: ")
    ).trim();
    name = rawName || "Store Administrator";
  } finally {
    rl.close();
  }

  const password = await promptHiddenPassword(
    `Admin password (${MIN_ADMIN_PASSWORD_LENGTH}-${MAX_ADMIN_PASSWORD_LENGTH} chars): `,
  );

  if (
    password.length < MIN_ADMIN_PASSWORD_LENGTH ||
    password.length > MAX_ADMIN_PASSWORD_LENGTH
  ) {
    throw new Error(
      `Password must be between ${MIN_ADMIN_PASSWORD_LENGTH} and ${MAX_ADMIN_PASSWORD_LENGTH} characters.`,
    );
  }

  const confirmPassword = await promptHiddenPassword("Confirm admin password: ");
  if (password !== confirmPassword) {
    throw new Error("Passwords did not match. No changes were saved.");
  }

  const devVarsStatus = ensureLocalDevVars();

  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "./wrangler.jsonc",
  });

  try {
    const result = await setupLocalAdminAccount(proxy.env.DB, {
      email,
      name,
      password,
    });

    console.log("");
    console.log(
      result.action === "created"
        ? "Created local administrator account."
        : "Updated existing local administrator credentials and revoked prior sessions.",
    );
    console.log(`Email: ${result.email}`);
    console.log(`Name:  ${result.name}`);
    console.log(`URL:   ${devVarsStatus.baseUrl}/admin/login`);
    console.log(
      "You can re-run `npm run admin:setup:local` anytime to update your local email or password.",
    );
  } finally {
    await proxy.dispose();
  }
}

main().catch((error) => {
  console.error(
    "Local admin setup failed:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
