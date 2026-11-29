"use client";

import Link from "next/link";

export default function AdminProtectedError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="admin-panel" style={{ maxWidth: "40rem" }}>
      <h1 className="admin-page-title">Unable to Load Admin Section</h1>
      <p className="admin-page-subtitle">
        A server error occurred while querying administrator data.
      </p>
      <div style={{ display: "flex", gap: "0.85rem", flexWrap: "wrap" }}>
        <button
          type="button"
          className="button button-primary"
          onClick={() => reset()}
        >
          Retry
        </button>
        <Link href="/admin" className="button button-outline">
          Back to Overview
        </Link>
      </div>
    </div>
  );
}
