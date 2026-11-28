import { getPlatformProxy } from "wrangler";
import { provisionAdminUser } from "../src/lib/auth/provision-admin";

async function main() {
  const email = process.env.ADMIN_SEED_EMAIL ?? "";
  const name = process.env.ADMIN_SEED_NAME ?? "Store Administrator";
  const password = process.env.ADMIN_SEED_PASSWORD ?? "";

  if (!email || !password) {
    console.error(
      "Missing ADMIN_SEED_EMAIL or ADMIN_SEED_PASSWORD. Pass credentials via environment variables (never commit them).",
    );
    process.exit(1);
  }

  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "./wrangler.jsonc",
  });

  try {
    const result = await provisionAdminUser(proxy.env.DB, {
      email,
      name,
      password,
    });

    console.log(
      JSON.stringify(
        {
          ok: true,
          created: result.created,
          userId: result.userId,
          email: result.email,
          role: result.role,
        },
        null,
        2,
      ),
    );
  } finally {
    await proxy.dispose();
  }
}

main().catch((error) => {
  console.error("Admin provisioning failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
