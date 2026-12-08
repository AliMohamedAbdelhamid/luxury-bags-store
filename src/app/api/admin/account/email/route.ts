import { dispatchAdminAuthAction, forwardAuthSetCookies } from "@/lib/admin/account-api";
import { validateChangeEmailInput } from "@/lib/admin/account-validation";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  EmailDeliveryConfigurationError,
  isVerificationEmailDeliveryConfigured,
} from "@/lib/auth/email-delivery";
import { getAuthRuntimeEnv } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdminApi(request);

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

    const validated = validateChangeEmailInput(parsedBody, session.user.email);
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
    if (!isVerificationEmailDeliveryConfigured(runtimeEnv)) {
      return adminJson(
        {
          error:
            "Verification email delivery is not configured for this environment yet. Set EMAIL_WEBHOOK_URL or RESEND_API_KEY and EMAIL_FROM before requesting an email change. Your current email address remains unchanged.",
          code: "EMAIL_DELIVERY_NOT_CONFIGURED",
          fieldErrors: {},
        },
        503,
      );
    }

    let deliveryError: unknown = null;
    const authResponse = await dispatchAdminAuthAction({
      runtimeEnv,
      authPath: "/change-email",
      incomingRequest: request,
      body: {
        newEmail: validated.data.newEmail,
        callbackURL: "/admin/account?emailUpdated=1",
      },
      authOptions: {
        onVerificationDeliveryError: (err) => {
          deliveryError = err;
        },
      },
    });

    if (deliveryError) {
      if (deliveryError instanceof EmailDeliveryConfigurationError) {
        return adminJson(
          {
            error: deliveryError.message,
            code: "EMAIL_DELIVERY_NOT_CONFIGURED",
            fieldErrors: {},
          },
          503,
        );
      }

      return adminJson(
        {
          error:
            "Unable to deliver verification email to the new address right now. Your current email address remains unchanged.",
          code: "EMAIL_DELIVERY_FAILED",
          fieldErrors: {},
        },
        502,
      );
    }

    const authBody = (await authResponse.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;

    if (!authResponse.ok) {
      if (authResponse.status === 429) {
        return adminJson(
          {
            error: "Too many email change requests. Please wait a minute and try again.",
            code: "RATE_LIMITED",
            fieldErrors: {},
          },
          429,
        );
      }

      return adminJson(
        {
          error: authBody?.message || "Unable to start email verification flow.",
          code: authBody?.code || "EMAIL_CHANGE_FAILED",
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
        pendingEmail: validated.data.newEmail,
        message:
          "Verification link sent to the new email address. Your current sign-in email will remain unchanged until verification is completed.",
      },
      200,
    );
    forwardAuthSetCookies(authResponse, response);
    return response;
  } catch (error) {
    return handleAdminApiError(error);
  }
}
