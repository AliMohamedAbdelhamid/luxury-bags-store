import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import { updateAdminProductInventory } from "@/lib/admin/inventory";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  try {
    await requireAdminApi(request);
    const { productId } = await context.params;
    const body = await request.json().catch(() => null);
    const db = await getDb();
    const item = await updateAdminProductInventory(db, productId, body);
    return adminJson({ item }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
