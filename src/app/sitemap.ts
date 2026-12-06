import type { MetadataRoute } from "next";
import { getSitemapEntries } from "@/lib/storefront/queries";
import { resolveStorefrontOrigin } from "@/lib/storefront/seo";
import { buildSitemapEntries } from "@/lib/storefront/seo-routes";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, data] = await Promise.all([
    resolveStorefrontOrigin(),
    getSitemapEntries(),
  ]);

  return buildSitemapEntries({
    origin,
    defaultLanguage: data.defaultLanguage,
    products: data.products,
    collections: data.collections,
  });
}
