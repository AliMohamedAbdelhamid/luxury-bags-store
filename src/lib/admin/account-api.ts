import "server-only";

import {
  createAuth,
  resolveAuthRuntimeConfig,
  type AuthRuntimeEnv,
  type CreateAuthOptions,
} from "@/lib/auth/config";

export function buildInternalAuthRequest(options: {
  runtimeEnv: AuthRuntimeEnv;
  authPath: "/change-password" | "/change-email";
  incomingRequest: Request;
  body: Record<string, unknown>;
}): Request {
  const { baseURL } = resolveAuthRuntimeConfig(options.runtimeEnv);
  const origin = new URL(baseURL).origin;
  const headers = new Headers({
    "Content-Type": "application/json",
    Origin: origin,
  });

  const cookie = options.incomingRequest.headers.get("cookie");
  if (cookie) {
    headers.set("Cookie", cookie);
  }

  const clientIp = options.incomingRequest.headers.get("cf-connecting-ip");
  if (clientIp) {
    headers.set("cf-connecting-ip", clientIp);
  }

  const userAgent = options.incomingRequest.headers.get("user-agent");
  if (userAgent) {
    headers.set("User-Agent", userAgent);
  }

  return new Request(`${baseURL}/api/auth${options.authPath}`, {
    method: "POST",
    headers,
    body: JSON.stringify(options.body),
  });
}

export function forwardAuthSetCookies(
  authResponse: Response,
  targetResponse: Response,
): void {
  const getSetCookie = (
    authResponse.headers as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;

  if (typeof getSetCookie === "function") {
    const cookies = getSetCookie.call(authResponse.headers);
    for (const cookie of cookies) {
      targetResponse.headers.append("Set-Cookie", cookie);
    }
    return;
  }

  const single = authResponse.headers.get("set-cookie");
  if (single) {
    targetResponse.headers.append("Set-Cookie", single);
  }
}

export async function dispatchAdminAuthAction(options: {
  runtimeEnv: AuthRuntimeEnv;
  authPath: "/change-password" | "/change-email";
  incomingRequest: Request;
  body: Record<string, unknown>;
  authOptions?: Omit<CreateAuthOptions, "enableNextCookies">;
}): Promise<Response> {
  const auth = createAuth(options.runtimeEnv, {
    ...options.authOptions,
    enableNextCookies: false,
  });
  const authRequest = buildInternalAuthRequest({
    runtimeEnv: options.runtimeEnv,
    authPath: options.authPath,
    incomingRequest: options.incomingRequest,
    body: options.body,
  });
  return auth.handler(authRequest);
}
