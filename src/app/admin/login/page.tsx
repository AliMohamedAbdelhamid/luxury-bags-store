import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AdminSignOutButton } from "@/components/admin/AdminSignOutButton";
import {
  resolveAdminAccess,
  sanitizeAdminNextPath,
} from "@/lib/auth/admin-access";
import { getAdminSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Admin Sign In",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [{ next, error }, sessionData] = await Promise.all([
    searchParams,
    getAdminSession(),
  ]);

  const safeNext = sanitizeAdminNextPath(next);
  const access = resolveAdminAccess(sessionData);

  if (access.status === "authorized") {
    redirect(safeNext);
  }

  if (access.status === "forbidden") {
    return (
      <div className="admin-auth-screen">
        <div className="admin-auth-card">
          <div>
            <p className="eyebrow">Access Denied</p>
            <h1 className="admin-page-title">Administrator Role Required</h1>
            <p className="admin-page-subtitle">
              Your account ({access.session.user.email}) is signed in but does
              not hold administrator privileges.
            </p>
          </div>
          <AdminSignOutButton className="button button-primary" />
          <Link href="/" className="admin-storefront-link">
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const initialError =
    error === "forbidden"
      ? "Administrator privileges are required to open the admin console."
      : null;

  return (
    <div className="admin-auth-screen">
      <div className="admin-auth-card">
        <div>
          <p className="eyebrow">Restricted Console</p>
          <h1 className="admin-page-title">Admin Sign In</h1>
          <p className="admin-page-subtitle">
            Invite-only store administration. Public registration is disabled.
          </p>
        </div>

        <AdminLoginForm nextPath={safeNext} initialError={initialError} />

        <div style={{ paddingTop: "0.25rem" }}>
          <Link href="/" className="admin-storefront-link">
            Back to Public Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
