import { NextResponse, type NextRequest } from "next/server";
import {
  applySecurityHeaders,
  generateCspNonce,
  isProductionHttpsRequest,
} from "@/lib/security/headers";
import { getLocaleFromPathname } from "@/lib/storefront/i18n";

export function proxy(request: NextRequest) {
  const nonce = generateCspNonce();
  const isDev = process.env.NODE_ENV === "development";
  const isProdHttps = isProductionHttpsRequest({
    url: request.url,
    headers: request.headers,
    nodeEnv: process.env.NODE_ENV,
  });

  const requestHeaders = new Headers(request.headers);
  const locale = getLocaleFromPathname(request.nextUrl.pathname);
  requestHeaders.set("x-site-locale", locale);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-nonce", nonce);

  applySecurityHeaders({
    headers: requestHeaders,
    pathname: request.nextUrl.pathname,
    nonce,
    isDev,
    isProductionHttps: isProdHttps,
  });

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  applySecurityHeaders({
    headers: response.headers,
    pathname: request.nextUrl.pathname,
    nonce,
    isDev,
    isProductionHttps: isProdHttps,
  });

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|placeholders/).*)"],
};
