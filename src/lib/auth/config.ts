import "server-only";

import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "@/db/schema";
import {
  MAX_ADMIN_PASSWORD_LENGTH,
  MIN_ADMIN_PASSWORD_LENGTH,
  MIN_AUTH_SECRET_LENGTH,
} from "./constants";
import {
  sendAuthVerificationEmail,
  type EmailDeliveryEnv,
} from "./email-delivery";

export { MIN_ADMIN_PASSWORD_LENGTH, MIN_AUTH_SECRET_LENGTH };

export interface AuthRuntimeEnv extends EmailDeliveryEnv {
  DB: D1Database;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
}

export interface VerificationEmailSendInput {
  user: {
    id: string;
    email: string;
    name?: string | null;
  };
  url: string;
  token: string;
}

export interface CreateAuthOptions {
  enableNextCookies?: boolean;
  sendVerificationEmail?: (input: VerificationEmailSendInput) => Promise<void>;
  onVerificationDeliveryError?: (error: unknown) => void;
}

export class AuthConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthConfigurationError";
  }
}

function isHttpsUrl(urlValue: string): boolean {
  try {
    return new URL(urlValue).protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveAuthRuntimeConfig(env: AuthRuntimeEnv): {
  secret: string;
  baseURL: string;
  useSecureCookies: boolean;
} {
  const secret = env.BETTER_AUTH_SECRET?.trim();
  if (!secret || secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new AuthConfigurationError(
      `BETTER_AUTH_SECRET must be configured and at least ${MIN_AUTH_SECRET_LENGTH} characters long.`,
    );
  }

  const baseURL = env.BETTER_AUTH_URL?.trim();
  if (!baseURL) {
    throw new AuthConfigurationError("BETTER_AUTH_URL must be configured.");
  }

  let parsed: URL;
  try {
    parsed = new URL(baseURL);
  } catch {
    throw new AuthConfigurationError("BETTER_AUTH_URL must be a valid URL.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new AuthConfigurationError("BETTER_AUTH_URL must use HTTP or HTTPS.");
  }

  const normalizedBaseUrl = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;

  return {
    secret,
    baseURL: normalizedBaseUrl,
    useSecureCookies: isHttpsUrl(normalizedBaseUrl),
  };
}

/**
 * Instantiates Better Auth bound to the request-scoped Cloudflare D1 instance.
 * Public registration is disabled via both `emailAndPassword.disableSignUp` and a
 * defense-in-depth `databaseHooks.user.create.before` guard.
 */
export function createAuth(env: AuthRuntimeEnv, options?: CreateAuthOptions) {
  if (!env.DB) {
    throw new AuthConfigurationError("Cloudflare D1 binding 'DB' is required for Better Auth.");
  }

  const { secret, baseURL, useSecureCookies } = resolveAuthRuntimeConfig(env);
  const db = drizzle(env.DB, { schema });
  const enableNextCookies = options?.enableNextCookies ?? true;

  return betterAuth({
    appName: "Luxury Bags Store",
    secret,
    baseURL,
    basePath: "/api/auth",
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        rateLimit: schema.rateLimit,
      },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_ADMIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_ADMIN_PASSWORD_LENGTH,
    },
    emailVerification: {
      sendVerificationEmail: async ({ user, url, token }) => {
        try {
          if (options?.sendVerificationEmail) {
            await options.sendVerificationEmail({ user, url, token });
            return;
          }
          await sendAuthVerificationEmail(env, {
            to: user.email,
            recipientName: user.name || "Store Admin",
            verificationUrl: url,
          });
        } catch (error) {
          options?.onVerificationDeliveryError?.(error);
          throw error;
        }
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "user",
          input: false,
        },
      },
      changeEmail: {
        enabled: true,
        updateEmailWithoutVerification: false,
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "rateLimit",
      window: 60,
      max: 10,
      customRules: {
        "/sign-in/email": {
          window: 60,
          max: 5,
        },
        "/change-password": {
          window: 60,
          max: 5,
        },
        "/change-email": {
          window: 60,
          max: 5,
        },
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
      useSecureCookies,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (_user, context) => {
            if (context !== null) {
              return false;
            }
          },
        },
      },
    },
    plugins: enableNextCookies ? [nextCookies()] : [],
  });
}

export type AppAuth = ReturnType<typeof createAuth>;
