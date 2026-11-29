export default function AdminProtectedLoading() {
  return (
    <div className="admin-panel" aria-busy="true" aria-live="polite">
      <p className="admin-page-subtitle">Loading administrator workspace...</p>
    </div>
  );
}
