// middleware.ts
// Edge-compatible route guard. Uses jose (Web Crypto) to verify the
// Supabase JWT we minted — no Firebase Admin, no Node.js deps.

import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

// These paths never require authentication
const PUBLIC_PATHS = [
  "/login",
  "/api/auth/supabase-token",
  "/api/auth/signout",
  "/_next",
  "/favicon.ico",
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Let public paths through immediately
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = req.cookies.get("sb-token")?.value;

  if (!token) {
    return redirectToLogin(req);
  }

  try {
    const secret = new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!);
    await jwtVerify(token, secret, { audience: "authenticated" });
    return NextResponse.next();
  } catch {
    // Expired or invalid — clear stale cookie and redirect
    const res = redirectToLogin(req);
    res.cookies.set("sb-token", "", { maxAge: 0, path: "/" });
    return res;
  }
}

function redirectToLogin(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  // Preserve intended destination so login can redirect back
  url.searchParams.set("from", req.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // Only run on actual page/API routes — skip Next.js internals and static files
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};