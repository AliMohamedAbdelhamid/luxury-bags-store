import { NextResponse, type NextRequest } from "next/server";
import { getLocaleFromPathname } from "@/lib/storefront/i18n";

export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  const locale = getLocaleFromPathname(request.nextUrl.pathname);
  requestHeaders.set("x-site-locale", locale);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|placeholders/|api/).*)"],
};
