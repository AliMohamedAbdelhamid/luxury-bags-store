import type { ReactNode } from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { getStorefrontChromeData } from "@/lib/storefront/queries";

export const dynamic = "force-dynamic";

export default async function EnglishStorefrontLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const { settings, site, hasCollections } = await getStorefrontChromeData();

  return (
    <StorefrontShell
      locale="en"
      settings={settings}
      site={site}
      hasCollections={hasCollections}
    >
      {children}
    </StorefrontShell>
  );
}
