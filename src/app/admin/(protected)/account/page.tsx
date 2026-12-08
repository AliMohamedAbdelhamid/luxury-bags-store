import type { Metadata } from "next";
import { AdminAccountSecurityClient } from "@/components/admin/AdminAccountSecurityClient";
import { isVerificationEmailDeliveryConfigured } from "@/lib/auth/email-delivery";
import { getAuthRuntimeEnv, requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Account & Security",
};

export const dynamic = "force-dynamic";

function resolveVerificationNotice(params: {
  emailUpdated?: string;
  error?: string;
}): { tone: "success" | "error"; message: string } | null {
  if (params.emailUpdated === "1") {
    return {
      tone: "success",
      message: "Your administrator sign-in email has been verified and updated.",
    };
  }

  if (params.error === "TOKEN_EXPIRED") {
    return {
      tone: "error",
      message:
        "That email verification link has expired. Submit the form below to request a new verification link.",
    };
  }

  if (params.error) {
    return {
      tone: "error",
      message:
        "Email verification link is invalid or could not be applied. Your current email remains unchanged.",
    };
  }

  return null;
}

export default async function AdminAccountSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ emailUpdated?: string; error?: string }>;
}) {
  const [session, resolvedParams, runtimeEnv] = await Promise.all([
    requireAdmin(),
    searchParams,
    getAuthRuntimeEnv(),
  ]);

  return (
    <AdminAccountSecurityClient
      adminName={session.user.name || "Store Admin"}
      currentEmail={session.user.email}
      emailVerified={Boolean(session.user.emailVerified)}
      emailDeliveryConfigured={isVerificationEmailDeliveryConfigured(runtimeEnv)}
      initialNotice={resolveVerificationNotice(resolvedParams)}
    />
  );
}
