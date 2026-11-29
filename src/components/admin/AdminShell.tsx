"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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
    enabled: false,
    plannedPhase: "M4.3",
  },
  {
    id: "collections",
    label: "Collections",
    href: "/admin/collections",
    enabled: false,
    plannedPhase: "M4.4",
  },
  {
    id: "inventory",
    label: "Inventory",
    href: "/admin/inventory",
    enabled: false,
    plannedPhase: "M4.3",
  },
  {
    id: "media",
    label: "Media",
    href: "/admin/media",
    enabled: false,
    plannedPhase: "M4.2",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/admin/settings",
    enabled: false,
    plannedPhase: "M4.5",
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

  return (
    <div className="admin-layout">
      <aside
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
                  <span
                    key={item.id}
                    className="admin-nav-item admin-nav-disabled"
                    aria-disabled="true"
                    title={`${item.label} scheduled for ${item.plannedPhase}`}
                  >
                    <span>{item.label}</span>
                    {item.plannedPhase ? (
                      <span className="admin-soon-pill">{item.plannedPhase}</span>
                    ) : null}
                  </span>
                );
              }

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="admin-nav-item"
                  data-active={active}
                  onClick={() => setSidebarOpen(false)}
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

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
