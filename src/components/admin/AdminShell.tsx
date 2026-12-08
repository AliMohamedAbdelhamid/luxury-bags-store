"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdminSignOutButton } from "./AdminSignOutButton";

export interface AdminNavSection {
  id: string;
  label: string;
  href: string;
  enabled: boolean;
  plannedPhase?: string;
}

export const ADMIN_NAV_SECTIONS: readonly AdminNavSection[] = [
  { id: "overview", label: "Overview", href: "/admin", enabled: true },
  {
    id: "products",
    label: "Products",
    href: "/admin/products",
    enabled: true,
  },
  {
    id: "collections",
    label: "Collections",
    href: "/admin/collections",
    enabled: true,
  },
  {
    id: "inventory",
    label: "Inventory",
    href: "/admin/inventory",
    enabled: true,
  },
  {
    id: "media",
    label: "Media",
    href: "/admin/media",
    enabled: true,
  },
  {
    id: "settings",
    label: "Settings",
    href: "/admin/settings",
    enabled: true,
  },
  {
    id: "account",
    label: "Account & Security",
    href: "/admin/account",
    enabled: true,
  },
];

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  children?: ReactNode;
}

export function AdminShell({
  adminName,
  adminEmail,
  children,
}: AdminShellProps) {
  const pathname = usePathname() || "/admin";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const [upcomingNotice, setUpcomingNotice] = useState<AdminNavSection | null>(
    null,
  );

  useEffect(() => {
    if (sidebarOpen) {
      const firstLink =
        sidebarRef.current?.querySelector<HTMLElement>("a[href]");
      firstLink?.focus();
    } else if (wasOpenRef.current) {
      toggleButtonRef.current?.focus();
    }
    wasOpenRef.current = sidebarOpen;

    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="admin-layout">
      {sidebarOpen ? (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside
        ref={sidebarRef}
        id="admin-sidebar"
        className="admin-sidebar"
        data-open={sidebarOpen}
        aria-label="Admin navigation"
      >
        <div>
          <div className="admin-brand-block">
            <p className="admin-brand-kicker">Store Management</p>
            <p className="admin-brand-heading">Admin Console</p>
          </div>

          <nav className="admin-nav-list">
            {ADMIN_NAV_SECTIONS.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);

              if (!item.enabled) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="admin-nav-item admin-nav-disabled"
                    aria-disabled="true"
                    title={`${item.label} scheduled for ${item.plannedPhase}`}
                    onClick={() => {
                      setUpcomingNotice(item);
                      setSidebarOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                    {item.plannedPhase ? (
                      <span className="admin-soon-pill">{item.plannedPhase}</span>
                    ) : null}
                  </button>
                );
              }

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="admin-nav-item"
                  data-active={active}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setUpcomingNotice(null);
                    setSidebarOpen(false);
                  }}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="admin-sidebar-footer">
          <div className="admin-user-meta">
            <span className="admin-user-name">{adminName}</span>
            <span>{adminEmail}</span>
          </div>
          <AdminSignOutButton />
        </div>
      </aside>

      <div className="admin-main-wrap">
        <header className="admin-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button
              ref={toggleButtonRef}
              type="button"
              className="admin-mobile-toggle"
              aria-expanded={sidebarOpen}
              aria-controls="admin-sidebar"
              onClick={() => setSidebarOpen((prev) => !prev)}
            >
              {sidebarOpen ? "Close Menu" : "Menu"}
            </button>
            <span
              style={{
                fontSize: "0.82rem",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--taupe)",
              }}
            >
              Private Workspace
            </span>
          </div>

          <Link href="/" className="admin-storefront-link">
            View Storefront
          </Link>
        </header>

        <main className="admin-content">
          {upcomingNotice ? (
            <div className="admin-phase-notice" role="status" aria-live="polite">
              <span>
                <strong>{upcomingNotice.label}</strong> management is scheduled
                for Milestone {upcomingNotice.plannedPhase ?? "upcoming"} and is
                not yet active in M4.1.
              </span>
              <button
                type="button"
                className="admin-phase-dismiss"
                onClick={() => setUpcomingNotice(null)}
              >
                Dismiss
              </button>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
