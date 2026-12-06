import type { Metadata } from "next";
import {
  Amiri,
  Cormorant_Garamond,
  DM_Sans,
  IBM_Plex_Sans_Arabic,
} from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { getDirection, isLocale, type Locale } from "@/lib/storefront/i18n";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif-en",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans-en",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-serif-ar",
  display: "swap",
});

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-sans-ar",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Luxury Handbags Catalog",
  description:
    "Quiet luxury handbags and structured leather silhouettes crafted for timeless daily carry.",
  robots: {
    index: true,
    follow: true,
  },
  twitter: {
    card: "summary",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const headerStore = await headers();
  const headerLocale = headerStore.get("x-site-locale");
  const locale: Locale = headerLocale && isLocale(headerLocale) ? headerLocale : "en";
  const dir = getDirection(locale);

  const fontClasses = [
    cormorant.variable,
    dmSans.variable,
    amiri.variable,
    ibmPlexArabic.variable,
  ].join(" ");

  return (
    <html lang={locale} dir={dir} className={fontClasses}>
      <body>{children}</body>
    </html>
  );
}
