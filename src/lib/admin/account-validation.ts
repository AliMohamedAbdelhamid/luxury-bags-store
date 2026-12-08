import {
  MAX_ADMIN_PASSWORD_LENGTH,
  MIN_ADMIN_PASSWORD_LENGTH,
} from "@/lib/auth/constants";

export interface ChangePasswordValidatedInput {
  currentPassword: string;
  newPassword: string;
  revokeOtherSessions: boolean;
}

export interface ChangeEmailValidatedInput {
  newEmail: string;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

export function countPasswordCharacterClasses(password: string): number {
  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[0-9]/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;
  return classes;
}

export function validateChangePasswordInput(
  rawInput: unknown,
): ValidationResult<ChangePasswordValidatedInput> {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      ok: false,
      message: "Password update payload must be a JSON object.",
      fieldErrors: {},
    };
  }

  const input = rawInput as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const currentPassword =
    typeof input.currentPassword === "string" ? input.currentPassword : "";
  const newPassword =
    typeof input.newPassword === "string" ? input.newPassword : "";
  const confirmPassword =
    typeof input.confirmPassword === "string" ? input.confirmPassword : "";
  const revokeOtherSessions =
    typeof input.revokeOtherSessions === "boolean"
      ? input.revokeOtherSessions
      : true;

  if (!currentPassword) {
    fieldErrors.currentPassword = "Current password is required.";
  } else if (currentPassword.length > MAX_ADMIN_PASSWORD_LENGTH) {
    fieldErrors.currentPassword = `Current password cannot exceed ${MAX_ADMIN_PASSWORD_LENGTH} characters.`;
  }

  if (!newPassword) {
    fieldErrors.newPassword = "New password is required.";
  } else if (CONTROL_CHAR_PATTERN.test(newPassword)) {
    fieldErrors.newPassword =
      "New password must not contain control characters.";
  } else if (newPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
    fieldErrors.newPassword = `New password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`;
  } else if (newPassword.length > MAX_ADMIN_PASSWORD_LENGTH) {
    fieldErrors.newPassword = `New password must not exceed ${MAX_ADMIN_PASSWORD_LENGTH} characters.`;
  } else if (countPasswordCharacterClasses(newPassword) < 3) {
    fieldErrors.newPassword =
      "Use at least 3 of: uppercase letters, lowercase letters, numbers, and symbols.";
  } else if (currentPassword && newPassword === currentPassword) {
    fieldErrors.newPassword =
      "New password must differ from your current password.";
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = "Please confirm your new password.";
  } else if (newPassword && confirmPassword !== newPassword) {
    fieldErrors.confirmPassword = "Password confirmation does not match.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message:
        Object.values(fieldErrors)[0] ??
        "Please review the highlighted password fields.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      currentPassword,
      newPassword,
      revokeOtherSessions,
    },
  };
}

export function validateChangeEmailInput(
  rawInput: unknown,
  currentEmail?: string | null,
): ValidationResult<ChangeEmailValidatedInput> {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      ok: false,
      message: "Email change payload must be a JSON object.",
      fieldErrors: {},
    };
  }

  const input = rawInput as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const rawEmail = typeof input.newEmail === "string" ? input.newEmail : "";
  const newEmail = rawEmail.trim().toLowerCase();

  if (!newEmail) {
    fieldErrors.newEmail = "New email address is required.";
  } else if (
    newEmail.length > 254 ||
    CONTROL_CHAR_PATTERN.test(newEmail) ||
    !EMAIL_PATTERN.test(newEmail)
  ) {
    fieldErrors.newEmail = "Please enter a valid email address.";
  } else if (
    currentEmail &&
    newEmail === currentEmail.trim().toLowerCase()
  ) {
    fieldErrors.newEmail =
      "New email address must differ from your current sign-in email.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message:
        Object.values(fieldErrors)[0] ?? "Please enter a valid new email address.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: { newEmail },
  };
}
