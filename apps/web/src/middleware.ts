import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/packages", "/ads", "/earnings", "/referral", "/withdraw", "/kyc", "/admin"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!needsAuth) return NextResponse.next();

  const hasAccess = Boolean(req.cookies.get("vn_access")?.value);
  const hasRefresh = Boolean(req.cookies.get("vn_refresh")?.value);
  if (!hasAccess && !hasRefresh) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/packages/:path*",
    "/ads/:path*",
    "/earnings/:path*",
    "/referral/:path*",
    "/withdraw/:path*",
    "/kyc/:path*",
    "/admin/:path*",
  ],
};
