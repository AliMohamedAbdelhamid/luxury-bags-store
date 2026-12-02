import Link from "next/link";

export default function AdminProductNotFound() {
  return (
    <div className="admin-panel" style={{ maxWidth: "38rem" }}>
      <h1 className="admin-page-title">Product Not Found</h1>
      <p className="admin-page-subtitle">
        The requested product ID does not exist in D1 or has been removed.
      </p>
      <div>
        <Link href="/admin/products" className="button button-primary">
          Back to Products
        </Link>
      </div>
    </div>
  );
}
