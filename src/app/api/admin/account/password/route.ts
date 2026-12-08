import { dispatchAdminAuthAction, forwardAuthSetCookies } from "@/lib/admin/account-api";
import { validateChangePasswordInput } from "@/lib/admin/account-validation";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import { getAuthRuntimeEnv } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdminApi(request);

    let parsedBody: unknown;
    try {
      parsedBody = await request.json();
    } catch {
      return adminJson(
        {
          error: "Request body must be valid JSON.",
          code: "VALIDATION_ERROR",
          fieldErrors: {},
        },
        400,
      );
    }

    const validated = validateChangePasswordInput(parsedBody);
    if (!validated.ok) {
      return adminJson(
        {
          error: validated.message,
          code: "VALIDATION_ERROR",
          fieldErrors: validated.fieldErrors,
        },
        400,
      );
    }

    const runtimeEnv = await getAuthRuntimeEnv();
    const authResponse = await dispatchAdminAuthAction({
      runtimeEnv,
      authPath: "/change-password",
      incomingRequest: request,
      body: {
        currentPassword: validated.data.currentPassword,
        newPassword: validated.data.newPassword,
        revokeOtherSessions: validated.data.revokeOtherSessions,
      },
    });

    const authBody = (await authResponse.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;

    if (!authResponse.ok) {
      if (authResponse.status === 429) {
        return adminJson(
          {
            error: "Too many password change attempts. Please wait a minute and try again.",
            code: "RATE_LIMITED",
            fieldErrors: {},
          },
          429,
        );
      }

      if (authBody?.code === "INVALID_PASSWORD") {
        return adminJson(
          {
            error: "Current password is incorrect.",
            code: "INVALID_PASSWORD",
            fieldErrors: {
              currentPassword: "Current password is incorrect.",
            },
          },
          400,
        );
      }

      return adminJson(
        {
          error: authBody?.message || "Unable to update administrator password.",
          code: authBody?.code || "PASSWORD_CHANGE_FAILED",
          fieldErrors: {},
        },
        authResponse.status >= 400 && authResponse.status < 500
          ? authResponse.status
          : 400,
      );
    }

    const response = adminJson(
      {
        ok: true,
        revokedOtherSessions: validated.data.revokeOtherSessions,
        message: validated.data.revokeOtherSessions
          ? "Administrator password updated and all other active sessions were signed out."
          : "Administrator password updated.",
      },
      200,
    );
    forwardAuthSetCookies(authResponse, response);
    return response;
  } catch (error) {
    return handleAdminApiError(error);
  }
}
