import Link from "next/link";

export default function AdminCollectionNotFound() {
  return (
    <div className="admin-panel" style={{ maxWidth: "38rem" }}>
      <h1 className="admin-page-title">Collection Not Found</h1>
      <p className="admin-page-subtitle">
        The requested collection ID does not exist in D1 or has been removed.
      </p>
      <div>
        <Link href="/admin/collections" className="button button-primary">
          Back to Collections
        </Link>
      </div>
    </div>
  );
}
