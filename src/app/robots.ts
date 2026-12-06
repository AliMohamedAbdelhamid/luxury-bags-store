import type { MetadataRoute } from "next";
import { resolveStorefrontOrigin } from "@/lib/storefront/seo";
import { buildRobotsConfig } from "@/lib/storefront/seo-routes";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await resolveStorefrontOrigin();
  return buildRobotsConfig(origin);
}
