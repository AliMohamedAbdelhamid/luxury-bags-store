import type { Metadata } from "next";
import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";
import { getDb } from "@/db";
import { queryAdminSettingsBundle } from "@/lib/admin/settings";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const db = await getDb();
  const initialBundle = await queryAdminSettingsBundle(db);

  return <AdminSettingsClient initialBundle={initialBundle} />;
}
