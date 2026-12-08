import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminAccountSecurityClient } from "@/components/admin/AdminAccountSecurityClient";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  validateChangeEmailInput,
  validateChangePasswordInput,
} from "@/lib/admin/account-validation";
import {
  EmailDeliveryConfigurationError,
  EmailDeliveryFailedError,
  isVerificationEmailDeliveryConfigured,
  resolveEmailDeliveryMode,
  sendAuthVerificationEmail,
} from "@/lib/auth/email-delivery";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/account",
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("Admin Account & Security validation", () => {
  it("validates change-password strength, current password requirement, and confirmation match", () => {
    expect(validateChangePasswordInput(null).ok).toBe(false);

    const missingCurrent = validateChangePasswordInput({
      currentPassword: "",
      newPassword: "Strong!Password123",
      confirmPassword: "Strong!Password123",
    });
    expect(missingCurrent.ok).toBe(false);
    if (!missingCurrent.ok) {
      expect(missingCurrent.fieldErrors.currentPassword).toBeTruthy();
    }

    const tooShort = validateChangePasswordInput({
      currentPassword: "Old!Password123",
      newPassword: "Short!1a",
      confirmPassword: "Short!1a",
    });
    expect(tooShort.ok).toBe(false);
    if (!tooShort.ok) {
      expect(tooShort.fieldErrors.newPassword).toContain("at least 12");
    }

    const weakClasses = validateChangePasswordInput({
      currentPassword: "Old!Password123",
      newPassword: "alllowercaseonlypassword",
      confirmPassword: "alllowercaseonlypassword",
    });
    expect(weakClasses.ok).toBe(false);
    if (!weakClasses.ok) {
      expect(weakClasses.fieldErrors.newPassword).toContain("at least 3");
    }

    const sameAsCurrent = validateChangePasswordInput({
      currentPassword: "Same!Password123",
      newPassword: "Same!Password123",
      confirmPassword: "Same!Password123",
    });
    expect(sameAsCurrent.ok).toBe(false);
    if (!sameAsCurrent.ok) {
      expect(sameAsCurrent.fieldErrors.newPassword).toContain("must differ");
      expect(sameAsCurrent.message).not.toContain("Same!Password123");
    }

    const mismatch = validateChangePasswordInput({
      currentPassword: "Old!Password123",
      newPassword: "New!Password123",
      confirmPassword: "Different!Password123",
    });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(mismatch.fieldErrors.confirmPassword).toContain("does not match");
    }

    const valid = validateChangePasswordInput({
      currentPassword: "Old!Password123",
      newPassword: "New!StrongPass99",
      confirmPassword: "New!StrongPass99",
      revokeOtherSessions: true,
    });
    expect(valid).toEqual({
      ok: true,
      data: {
        currentPassword: "Old!Password123",
        newPassword: "New!StrongPass99",
        revokeOtherSessions: true,
      },
    });
  });

  it("validates and normalizes new admin email addresses", () => {
    const empty = validateChangeEmailInput({ newEmail: "   " }, "admin@example.com");
    expect(empty.ok).toBe(false);

    const invalid = validateChangeEmailInput(
      { newEmail: "not-an-email" },
      "admin@example.com",
    );
    expect(invalid.ok).toBe(false);

    const unchanged = validateChangeEmailInput(
      { newEmail: " ADMIN@Example.COM " },
      "admin@example.com",
    );
    expect(unchanged.ok).toBe(false);

    const valid = validateChangeEmailInput(
      { newEmail: "  NewOwner@Maison.Example " },
      "admin@example.com",
    );
    expect(valid).toEqual({
      ok: true,
      data: {
        newEmail: "newowner@maison.example",
      },
    });
  });
});

describe("Verification email delivery configuration", () => {
  it("fails closed when unconfigured or misconfigured and enables webhook or Resend when valid", async () => {
    expect(isVerificationEmailDeliveryConfigured({})).toBe(false);
    expect(resolveEmailDeliveryMode({ RESEND_API_KEY: "re_123" })).toBe(
      "unconfigured",
    );
    expect(
      resolveEmailDeliveryMode({ EMAIL_WEBHOOK_URL: "http://remote.insecure/hook" }),
    ).toBe("unconfigured");
    expect(
      resolveEmailDeliveryMode({ EMAIL_WEBHOOK_URL: "https://hook.example.com/send" }),
    ).toBe("webhook");
    expect(
      resolveEmailDeliveryMode({
        EMAIL_WEBHOOK_URL: "http://127.0.0.1:4010/send-email",
      }),
    ).toBe("webhook");
    expect(
      resolveEmailDeliveryMode({
        RESEND_API_KEY: "re_test_key",
        EMAIL_FROM: "Atelier <noreply@maison.example.com>",
      }),
    ).toBe("resend");

    await expect(
      sendAuthVerificationEmail(
        {},
        {
          to: "owner@example.com",
          recipientName: "Owner",
          verificationUrl: "https://maison.example.com/api/auth/verify-email?token=abc",
        },
      ),
    ).rejects.toBeInstanceOf(EmailDeliveryConfigurationError);

    const fetchMock = vi.fn().mockResolvedValue(new Response("error", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await expect(
        sendAuthVerificationEmail(
          { EMAIL_WEBHOOK_URL: "https://hook.example.com/send" },
          {
            to: "owner@example.com",
            recipientName: "Owner",
            verificationUrl: "https://maison.example.com/api/auth/verify-email?token=abc",
          },
        ),
      ).rejects.toBeInstanceOf(EmailDeliveryFailedError);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("Admin Account & Security UI rendering", () => {
  it("links Account & Security in AdminShell navigation cleanly", () => {
    const shellHtml = renderToStaticMarkup(
      createElement(
        AdminShell,
        {
          adminName: "Owner",
          adminEmail: "owner@example.com",
        },
        createElement("div", null, "Body"),
      ),
    );
    expect(shellHtml).toContain('href="/admin/account"');
    expect(shellHtml).toContain("Account &amp; Security");
    expect(shellHtml).toContain('aria-current="page"');
  });

  it("renders password and email change forms with honest unconfigured delivery notice", () => {
    const html = renderToStaticMarkup(
      createElement(AdminAccountSecurityClient, {
        adminName: "Store Admin",
        currentEmail: "owner@example.com",
        emailVerified: true,
        emailDeliveryConfigured: false,
        initialNotice: null,
      }),
    );

    expect(html).toContain("Account &amp; Security");
    expect(html).toContain("Change Password");
    expect(html).toContain('name="currentPassword"');
    expect(html).toContain('name="newPassword"');
    expect(html).toContain('name="confirmPassword"');
    expect(html).toContain("Change Sign-In Email");
    expect(html).toContain('name="newEmail"');
    expect(html).toContain("owner@example.com");
    expect(html).toContain("Not configured");
    expect(html).toContain(
      "Your sign-in email will not change until the new address is verified.",
    );
  });
});
