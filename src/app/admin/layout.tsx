import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LocaleDocumentSync } from "@/components/storefront/LocaleDocumentSync";
import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin Console",
    template: "%s | Admin Console",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminRootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="admin-root" lang="en" dir="ltr">
      <LocaleDocumentSync locale="en" />
      {children}
    </div>
  );
}
