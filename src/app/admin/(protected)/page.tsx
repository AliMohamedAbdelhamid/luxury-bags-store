import type { Metadata } from "next";
import { getDb } from "@/db";
import { AdminOverviewContent } from "@/features/admin/AdminOverviewView";
import { queryAdminOverviewData } from "@/lib/admin/overview";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Overview",
};

export default async function AdminOverviewPage() {
  await requireAdmin();
  const db = await getDb();
  const data = await queryAdminOverviewData(db);

  return <AdminOverviewContent data={data} />;
}
