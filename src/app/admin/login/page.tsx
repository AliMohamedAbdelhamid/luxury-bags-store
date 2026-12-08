import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AdminSignOutButton } from "@/components/admin/AdminSignOutButton";
import {
  resolveAdminAccess,
  sanitizeAdminNextPath,
} from "@/lib/auth/admin-access";
import { getSafeAdminSessionLookup } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Admin Sign In",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [{ next, error }, sessionLookup] = await Promise.all([
    searchParams,
    getSafeAdminSessionLookup(),
  ]);

  if (sessionLookup.status === "misconfigured") {
    return (
      <>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <main id="main-content" className="admin-auth-screen">
          <div className="admin-auth-card">
            <div>
              <p className="eyebrow">Configuration Required</p>
              <h1 className="admin-page-title">Admin Auth Not Configured</h1>
              <p className="admin-page-subtitle">{sessionLookup.message}</p>
            </div>
            <div className="admin-alert" role="alert">
              Configure <code>BETTER_AUTH_SECRET</code> (32+ random characters)
              and <code>BETTER_AUTH_URL</code> in local <code>.dev.vars</code>{" "}
              for Wrangler preview (or Cloudflare Worker secrets in production),
              then restart preview.
            </div>
            <Link href="/" className="admin-storefront-link">
              Back to Public Storefront
            </Link>
          </div>
        </main>
      </>
    );
  }

  const safeNext = sanitizeAdminNextPath(next);
  const access = resolveAdminAccess(sessionLookup.session);

  if (access.status === "authorized") {
    redirect(safeNext);
  }

  if (access.status === "forbidden") {
    return (
      <>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <main id="main-content" className="admin-auth-screen">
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
        </main>
      </>
    );
  }

  const initialError =
    error === "forbidden"
      ? "Administrator privileges are required to open the admin console."
      : null;

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <main id="main-content" className="admin-auth-screen">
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
      </main>
    </>
  );
}
