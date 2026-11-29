"use client";

import Link from "next/link";

export default function AdminRootError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="admin-auth-screen">
      <div className="admin-auth-card">
        <h1 className="admin-page-title">Admin Error</h1>
        <p className="admin-page-subtitle">
          An error occurred while loading the administrator route.
        </p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => reset()}
        >
          Retry
        </button>
        <Link href="/admin/login" className="admin-storefront-link">
          Return to Admin Sign In
        </Link>
      </div>
    </div>
  );
}
