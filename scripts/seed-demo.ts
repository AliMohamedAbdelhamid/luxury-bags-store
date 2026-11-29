import { getPlatformProxy } from "wrangler";
import { seedStorefrontDemoData } from "../src/lib/storefront/seed-demo";

async function main() {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "./wrangler.jsonc",
  });

  try {
    const result = await seedStorefrontDemoData(proxy.env.DB);
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  } finally {
    await proxy.dispose();
  }
}

main().catch((error) => {
  console.error("Demo seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
