"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  localizePath,
  stripLocalePrefix,
  type Locale,
  type StorefrontDictionary,
} from "@/lib/storefront/i18n";

interface HeaderNavProps {
  locale: Locale;
  brandName: string;
  logoUrl: string | null;
  logoAlt: string;
  hasCollections?: boolean;
  dict: StorefrontDictionary;
}

function LanguageSwitchLink({
  locale,
  label,
  text,
}: {
  locale: Locale;
  label: string;
  text: string;
}) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const targetLocale: Locale = locale === "en" ? "ar" : "en";
  const queryString = searchParams.toString();
  const targetPath = localizePath(
    queryString ? `${pathname}?${queryString}` : pathname,
    targetLocale,
  );

  return (
    <Link
      href={targetPath}
      className="lang-switch"
      aria-label={label}
      hrefLang={targetLocale}
      lang={targetLocale}
    >
      {text}
    </Link>
  );
}

export function HeaderNav({
  locale,
  brandName,
  logoUrl,
  logoAlt,
  hasCollections = true,
  dict,
}: HeaderNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname() || "/";
  const basePath = stripLocalePrefix(pathname);

  const navItems = [
    { href: localizePath("/", locale), base: "/", label: dict.nav.home },
    ...(hasCollections
      ? [
          {
            href: localizePath("/collections", locale),
            base: "/collections",
            label: dict.nav.collections,
          },
        ]
      : []),
    {
      href: localizePath("/products", locale),
      base: "/products",
      label: dict.nav.products,
    },
    { href: localizePath("/about", locale), base: "/about", label: dict.nav.about },
    {
      href: localizePath("/contact", locale),
      base: "/contact",
      label: dict.nav.contact,
    },
  ];

  const isActive = (itemBase: string) => {
    if (itemBase === "/") {
      return basePath === "/";
    }
    return basePath === itemBase || basePath.startsWith(`${itemBase}/`);
  };

  const targetLocale: Locale = locale === "en" ? "ar" : "en";
  const fallbackSwitchHref = localizePath(pathname, targetLocale);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? dict.nav.menuClose : dict.nav.menuOpen}
        </button>

        <nav className="header-nav" aria-label={dict.footer.navigationHeading}>
          {navItems.map((item) => (
            <Link
              key={item.base}
              href={item.href}
              className="nav-link"
              data-active={isActive(item.base)}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link href={localizePath("/", locale)} className="brand-mark">
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt={logoAlt}
              width={140}
              height={36}
              sizes="140px"
              className="brand-logo-img"
              priority
            />
          ) : (
            <span className="brand-title">{brandName}</span>
          )}
        </Link>

        <div className="header-actions">
          <Suspense
            fallback={
              <Link
                href={fallbackSwitchHref}
                className="lang-switch"
                aria-label={dict.nav.switchLanguageLabel}
              >
                {dict.nav.switchLanguageText}
              </Link>
            }
          >
            <LanguageSwitchLink
              locale={locale}
              label={dict.nav.switchLanguageLabel}
              text={dict.nav.switchLanguageText}
            />
          </Suspense>
        </div>
      </div>

      <div
        id="mobile-nav-drawer"
        className="mobile-drawer"
        data-open={menuOpen}
      >
        <div className="container mobile-drawer-list">
          {navItems.map((item) => (
            <Link
              key={item.base}
              href={item.href}
              className="nav-link"
              data-active={isActive(item.base)}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
