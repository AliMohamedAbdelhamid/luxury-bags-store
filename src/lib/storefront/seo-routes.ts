import type { MetadataRoute } from "next";
import type { SupportedLanguage } from "@/db/schema";
import { localizePath } from "./i18n";

export interface SitemapInput {
  origin: string | null;
  defaultLanguage: SupportedLanguage;
  products: Array<{ slug: string; lastModified: Date }>;
  collections: Array<{ slug: string; lastModified: Date }>;
  now?: Date;
}

export function buildRobotsConfig(origin: string | null): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/api", "/api/"],
    },
    ...(origin ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}

function buildBilingualSitemapPair(options: {
  origin: string;
  basePath: string;
  defaultLanguage: SupportedLanguage;
  lastModified: Date;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  priority: number;
}): MetadataRoute.Sitemap {
  const {
    origin,
    basePath,
    defaultLanguage,
    lastModified,
    changeFrequency,
    priority,
  } = options;
  const enUrl = `${origin}${localizePath(basePath, "en")}`;
  const arUrl = `${origin}${localizePath(basePath, "ar")}`;
  const defaultUrl = `${origin}${localizePath(basePath, defaultLanguage)}`;

  const languages: Record<string, string> = {
    en: enUrl,
    ar: arUrl,
    "x-default": defaultUrl,
  };

  return [
    {
      url: enUrl,
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages },
    },
    {
      url: arUrl,
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages },
    },
  ];
}

export function buildSitemapEntries(input: SitemapInput): MetadataRoute.Sitemap {
  const { origin, defaultLanguage, products, collections, now = new Date() } =
    input;
  if (!origin) {
    return [];
  }

  const staticRoutes: Array<{
    basePath: string;
    changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
    priority: number;
  }> = [
    { basePath: "/", changeFrequency: "weekly", priority: 1.0 },
    { basePath: "/products", changeFrequency: "daily", priority: 0.9 },
    ...(collections.length > 0
      ? [
          {
            basePath: "/collections",
            changeFrequency: "weekly" as const,
            priority: 0.8,
          },
        ]
      : []),
    { basePath: "/about", changeFrequency: "monthly", priority: 0.5 },
    { basePath: "/contact", changeFrequency: "monthly", priority: 0.5 },
  ];

  const entries: MetadataRoute.Sitemap = [];

  for (const route of staticRoutes) {
    entries.push(
      ...buildBilingualSitemapPair({
        origin,
        basePath: route.basePath,
        defaultLanguage,
        lastModified: now,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
      }),
    );
  }

  for (const collection of collections) {
    entries.push(
      ...buildBilingualSitemapPair({
        origin,
        basePath: `/collections/${collection.slug}`,
        defaultLanguage,
        lastModified: collection.lastModified,
        changeFrequency: "weekly",
        priority: 0.8,
      }),
    );
  }

  for (const product of products) {
    entries.push(
      ...buildBilingualSitemapPair({
        origin,
        basePath: `/products/${product.slug}`,
        defaultLanguage,
        lastModified: product.lastModified,
        changeFrequency: "weekly",
        priority: 0.8,
      }),
    );
  }

  return entries;
}
