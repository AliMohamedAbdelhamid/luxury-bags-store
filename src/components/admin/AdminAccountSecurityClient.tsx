"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  validateChangeEmailInput,
  validateChangePasswordInput,
} from "@/lib/admin/account-validation";
import { MIN_ADMIN_PASSWORD_LENGTH } from "@/lib/auth/constants";

interface AdminAccountSecurityClientProps {
  adminName: string;
  currentEmail: string;
  emailVerified: boolean;
  emailDeliveryConfigured: boolean;
  initialNotice?: {
    tone: "success" | "error";
    message: string;
  } | null;
}

export function AdminAccountSecurityClient({
  adminName,
  currentEmail,
  emailVerified,
  emailDeliveryConfigured,
  initialNotice = null,
}: AdminAccountSecurityClientProps) {
  const router = useRouter();

  const [notice, setNotice] = useState(initialNotice);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordFeedback, setPasswordFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  // Change Email state
  const [newEmail, setNewEmail] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<
    string | null
  >(null);
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({});
  const [emailFeedback, setEmailFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [emailSubmitting, setEmailSubmitting] = useState(false);

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordFeedback(null);

    const validation = validateChangePasswordInput({
      currentPassword,
      newPassword,
      confirmPassword,
      revokeOtherSessions,
    });

    if (!validation.ok) {
      setPasswordErrors(validation.fieldErrors);
      setPasswordFeedback({
        tone: "error",
        message: validation.message,
      });
      return;
    }

    setPasswordErrors({});
    setPasswordSubmitting(true);

    try {
      const response = await fetch("/api/admin/account/password", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
          revokeOtherSessions,
        }),
      });

      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        message?: string;
        fieldErrors?: Record<string, string>;
      } | null;

      if (!response.ok || !body?.ok) {
        setPasswordErrors(body?.fieldErrors ?? {});
        setPasswordFeedback({
          tone: "error",
          message:
            body?.error ?? "Unable to update administrator password right now.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      setPasswordFeedback({
        tone: "success",
        message:
          body.message ?? "Administrator password updated successfully.",
      });
      router.refresh();
    } catch {
      setPasswordFeedback({
        tone: "error",
        message: "Network error while updating password. Please try again.",
      });
    } finally {
      setPasswordSubmitting(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEmailFeedback(null);

    const validation = validateChangeEmailInput({ newEmail }, currentEmail);
    if (!validation.ok) {
      setEmailErrors(validation.fieldErrors);
      setEmailFeedback({
        tone: "error",
        message: validation.message,
      });
      return;
    }

    setEmailErrors({});
    setEmailSubmitting(true);

    try {
      const response = await fetch("/api/admin/account/email", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          newEmail: validation.data.newEmail,
        }),
      });

      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        pendingEmail?: string;
        error?: string;
        message?: string;
        fieldErrors?: Record<string, string>;
      } | null;

      if (!response.ok || !body?.ok) {
        setEmailErrors(body?.fieldErrors ?? {});
        setEmailFeedback({
          tone: "error",
          message:
            body?.error ??
            "Unable to start email verification. Your current email address remains unchanged.",
        });
        return;
      }

      setPendingVerificationEmail(body.pendingEmail ?? validation.data.newEmail);
      setNewEmail("");
      setEmailErrors({});
      setEmailFeedback({
        tone: "success",
        message:
          body.message ??
          "Verification email sent. Your current email remains unchanged until verified.",
      });
    } catch {
      setEmailFeedback({
        tone: "error",
        message:
          "Network error while requesting email verification. Your current email remains unchanged.",
      });
    } finally {
      setEmailSubmitting(false);
    }
  };

  return (
    <div>
      <header className="admin-page-head">
        <h1 className="admin-page-title">Account &amp; Security</h1>
        <p className="admin-page-subtitle">
          Manage administrator credentials and verified sign-in email for{" "}
          <strong>{adminName}</strong>.
        </p>
      </header>

      {notice ? (
        <div
          className={
            notice.tone === "error"
              ? "admin-alert admin-feedback-banner"
              : "admin-success-banner admin-feedback-banner"
          }
          role={notice.tone === "error" ? "alert" : "status"}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            className="admin-phase-dismiss"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="admin-panels-grid">
        {/* Panel 1: Change Password */}
        <section className="admin-panel" aria-labelledby="account-password-heading">
          <div>
            <h2 id="account-password-heading" className="admin-panel-title">
              Change Password
            </h2>
            <p className="admin-panel-note">
              Enter your current password and choose a strong replacement (at least{" "}
              {MIN_ADMIN_PASSWORD_LENGTH} characters with at least 3 of uppercase,
              lowercase, numbers, and symbols).
            </p>
          </div>

          {passwordFeedback ? (
            <div
              className={
                passwordFeedback.tone === "error"
                  ? "admin-alert"
                  : "admin-success-banner"
              }
              role={passwordFeedback.tone === "error" ? "alert" : "status"}
            >
              {passwordFeedback.message}
            </div>
          ) : null}

          <form
            className="admin-form"
            onSubmit={(event) => void handlePasswordSubmit(event)}
            noValidate
          >
            <div className="admin-field">
              <label htmlFor="account-current-password" className="admin-label">
                Current Password *
              </label>
              <input
                id="account-current-password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                className="admin-input"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                disabled={passwordSubmitting}
              />
              {passwordErrors.currentPassword ? (
                <p className="admin-field-error">
                  {passwordErrors.currentPassword}
                </p>
              ) : null}
            </div>

            <div className="admin-field">
              <label htmlFor="account-new-password" className="admin-label">
                New Password *
              </label>
              <input
                id="account-new-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_ADMIN_PASSWORD_LENGTH}
                className="admin-input"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                disabled={passwordSubmitting}
              />
              {passwordErrors.newPassword ? (
                <p className="admin-field-error">{passwordErrors.newPassword}</p>
              ) : null}
            </div>

            <div className="admin-field">
              <label htmlFor="account-confirm-password" className="admin-label">
                Confirm New Password *
              </label>
              <input
                id="account-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_ADMIN_PASSWORD_LENGTH}
                className="admin-input"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={passwordSubmitting}
              />
              {passwordErrors.confirmPassword ? (
                <p className="admin-field-error">
                  {passwordErrors.confirmPassword}
                </p>
              ) : null}
            </div>

            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                checked={revokeOtherSessions}
                onChange={(event) => setRevokeOtherSessions(event.target.checked)}
                disabled={passwordSubmitting}
              />
              <span>Sign out all other active admin sessions</span>
            </label>

            <div>
              <button
                type="submit"
                className="button button-primary"
                disabled={passwordSubmitting}
              >
                {passwordSubmitting ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </form>
        </section>

        {/* Panel 2: Change Email with Verification */}
        <section className="admin-panel" aria-labelledby="account-email-heading">
          <div>
            <h2 id="account-email-heading" className="admin-panel-title">
              Change Sign-In Email
            </h2>
            <p className="admin-panel-note">
              Email updates use verification links. Your sign-in email will not
              change until the new address is verified.
            </p>
          </div>

          <div className="admin-reference-box">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.5rem",
                flexWrap: "wrap",
              }}
            >
              <span>
                Current sign-in email: <strong>{currentEmail}</strong>
              </span>
              <span
                className="admin-status-pill"
                data-tone={emailVerified ? "published" : "low_stock"}
              >
                {emailVerified ? "Verified" : "Unverified"}
              </span>
            </div>
            <div style={{ marginTop: "0.45rem", color: "var(--taupe)" }}>
              Verification email delivery:{" "}
              <strong>
                {emailDeliveryConfigured
                  ? "Configured"
                  : "Not configured (requires EMAIL_WEBHOOK_URL or RESEND_API_KEY + EMAIL_FROM)"}
              </strong>
            </div>
          </div>

          {!emailDeliveryConfigured ? (
            <div className="admin-alert" role="note">
              Outbound verification email delivery is not configured in this
              environment yet. Add <code>EMAIL_WEBHOOK_URL</code> or{" "}
              <code>RESEND_API_KEY</code> and <code>EMAIL_FROM</code> to server
              secrets before requesting an email change.
            </div>
          ) : null}

          {pendingVerificationEmail ? (
            <div className="admin-success-banner" role="status">
              Pending verification for <strong>{pendingVerificationEmail}</strong>.
              Active sign-in email remains <strong>{currentEmail}</strong> until
              verified.
            </div>
          ) : null}

          {emailFeedback ? (
            <div
              className={
                emailFeedback.tone === "error"
                  ? "admin-alert"
                  : "admin-success-banner"
              }
              role={emailFeedback.tone === "error" ? "alert" : "status"}
            >
              {emailFeedback.message}
            </div>
          ) : null}

          <form
            className="admin-form"
            onSubmit={(event) => void handleEmailSubmit(event)}
            noValidate
          >
            <div className="admin-field">
              <label htmlFor="account-new-email" className="admin-label">
                New Email Address *
              </label>
              <input
                id="account-new-email"
                name="newEmail"
                type="email"
                autoComplete="email"
                required
                className="admin-input"
                placeholder="new-admin@example.com"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                disabled={emailSubmitting || !emailDeliveryConfigured}
              />
              {emailErrors.newEmail ? (
                <p className="admin-field-error">{emailErrors.newEmail}</p>
              ) : null}
            </div>

            <div>
              <button
                type="submit"
                className="button button-primary"
                disabled={emailSubmitting || !emailDeliveryConfigured}
              >
                {emailSubmitting
                  ? "Sending Verification..."
                  : "Send Verification Email"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
