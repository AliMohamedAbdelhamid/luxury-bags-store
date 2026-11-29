import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminSignOutButton } from "@/components/admin/AdminSignOutButton";
import { resolveAdminAccess } from "@/lib/auth/admin-access";
import { getSafeAdminSessionLookup } from "@/lib/auth/session";

export default async function AdminProtectedLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const sessionLookup = await getSafeAdminSessionLookup();

  if (sessionLookup.status === "misconfigured") {
    redirect("/admin/login");
  }

  const access = resolveAdminAccess(sessionLookup.session);

  if (access.status === "unauthenticated") {
    redirect("/admin/login");
  }

  if (access.status === "forbidden") {
    return (
      <div className="admin-auth-screen">
        <div className="admin-auth-card">
          <div>
            <p className="eyebrow">403 Forbidden</p>
            <h1 className="admin-page-title">Access Denied</h1>
            <p className="admin-page-subtitle">
              Signed-in account ({access.session.user.email}) is not authorized
              to access administrator tools.
            </p>
          </div>
          <AdminSignOutButton className="button button-primary" />
          <Link href="/" className="admin-storefront-link">
            Return to Public Storefront
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminShell
      adminName={access.session.user.name || "Store Admin"}
      adminEmail={access.session.user.email}
    >
      {children}
    </AdminShell>
  );
}
