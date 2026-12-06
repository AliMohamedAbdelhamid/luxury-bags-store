import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import { createOptionalServerMediaStorage } from "@/lib/admin/media";
import {
  AdminSettingsServiceError,
  queryAdminSettingsBundle,
  updateAdminSettingsBundle,
} from "@/lib/admin/settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi(request);
    const db = await getDb();
    const bundle = await queryAdminSettingsBundle(db);
    return adminJson(bundle, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdminApi(request);

    let parsedBody: unknown;
    try {
      parsedBody = await request.json();
    } catch {
      throw new AdminSettingsServiceError(
        "VALIDATION_ERROR",
        "Request body must be valid JSON.",
        400,
      );
    }

    const db = await getDb();
    const storage = await createOptionalServerMediaStorage();
    const updated = await updateAdminSettingsBundle(db, parsedBody, storage);
    return adminJson(updated, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
