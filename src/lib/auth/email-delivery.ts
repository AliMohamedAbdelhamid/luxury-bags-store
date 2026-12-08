import "server-only";

export interface EmailDeliveryEnv {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_WEBHOOK_URL?: string;
  EMAIL_WEBHOOK_BEARER_TOKEN?: string;
}

export interface VerificationEmailPayload {
  to: string;
  recipientName: string;
  verificationUrl: string;
  brandName?: string;
}

export class EmailDeliveryConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailDeliveryConfigurationError";
  }
}

export class EmailDeliveryFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailDeliveryFailedError";
  }
}

function isValidHttpEndpoint(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") return true;
    if (parsed.protocol === "http:") {
      const host = parsed.hostname.toLowerCase();
      return host === "127.0.0.1" || host === "localhost" || host === "[::1]";
    }
    return false;
  } catch {
    return false;
  }
}

function isValidEmailAddress(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 320) return false;
  // Accepts either `addr@domain.tld` or `Display Name <addr@domain.tld>`
  const angleMatch = trimmed.match(/<([^<>]+)>$/);
  const emailPart = (angleMatch?.[1] ?? trimmed).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPart);
}

export function resolveEmailDeliveryMode(
  env: EmailDeliveryEnv,
): "webhook" | "resend" | "unconfigured" {
  if (isValidHttpEndpoint(env.EMAIL_WEBHOOK_URL)) {
    return "webhook";
  }

  const resendKey = env.RESEND_API_KEY?.trim();
  const emailFrom = env.EMAIL_FROM?.trim();
  if (resendKey && isValidEmailAddress(emailFrom)) {
    return "resend";
  }

  return "unconfigured";
}

export function isVerificationEmailDeliveryConfigured(
  env: EmailDeliveryEnv,
): boolean {
  return resolveEmailDeliveryMode(env) !== "unconfigured";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildVerificationEmailMessage(payload: VerificationEmailPayload) {
  const brand = payload.brandName?.trim() || "Luxury Bags Store";
  const recipient = payload.recipientName.trim() || "Administrator";
  const subject = `${brand} — Verify your new admin email address`;
  const text = [
    `Hello ${recipient},`,
    "",
    `A request was made to change your administrator sign-in email for ${brand}.`,
    "Open the verification link below to confirm this new email address:",
    "",
    payload.verificationUrl,
    "",
    "If you did not request this change, you can safely ignore this message. Your current email will remain active until verified.",
  ].join("\n");

  const html = [
    `<p>Hello ${escapeHtml(recipient)},</p>`,
    `<p>A request was made to change your administrator sign-in email for <strong>${escapeHtml(brand)}</strong>.</p>`,
    `<p><a href="${escapeHtml(payload.verificationUrl)}">Verify New Email Address</a></p>`,
    `<p>If the button does not work, copy and paste this URL into your browser:</p>`,
    `<p><code>${escapeHtml(payload.verificationUrl)}</code></p>`,
    `<p>If you did not request this change, you can safely ignore this message. Your current email will remain active until verified.</p>`,
  ].join("\n");

  return { subject, text, html };
}

/**
 * Dispatches Better Auth email-change verification messages via an environment-configured
 * HTTP webhook or Resend HTTP API (zero paid packages). Fails closed when unconfigured.
 */
export async function sendAuthVerificationEmail(
  env: EmailDeliveryEnv,
  payload: VerificationEmailPayload,
): Promise<void> {
  const mode = resolveEmailDeliveryMode(env);
  if (mode === "unconfigured") {
    throw new EmailDeliveryConfigurationError(
      "Verification email delivery is not configured. Set EMAIL_WEBHOOK_URL or RESEND_API_KEY and EMAIL_FROM before requesting an email change.",
    );
  }

  const message = buildVerificationEmailMessage(payload);

  if (mode === "webhook") {
    const webhookUrl = env.EMAIL_WEBHOOK_URL!.trim();
    const bearer = env.EMAIL_WEBHOOK_BEARER_TOKEN?.trim();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        to: payload.to,
        from: env.EMAIL_FROM?.trim() || undefined,
        subject: message.subject,
        text: message.text,
        html: message.html,
        verificationUrl: payload.verificationUrl,
      }),
    });

    if (!response.ok) {
      throw new EmailDeliveryFailedError(
        `Email delivery webhook failed with status ${response.status}.`,
      );
    }
    return;
  }

  const resendApiKey = env.RESEND_API_KEY!.trim();
  const from = env.EMAIL_FROM!.trim();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resendApiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [payload.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
  });

  if (!response.ok) {
    throw new EmailDeliveryFailedError(
      `Transactional email provider failed with status ${response.status}.`,
    );
  }
}
