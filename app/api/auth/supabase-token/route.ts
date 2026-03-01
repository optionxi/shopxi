// app/api/auth/supabase-token/route.ts
//
// 🔑 THE CORE BRIDGE:
// 1. Client sends Firebase ID token
// 2. Rate limit check (10 req/min per IP via Upstash)
// 3. Firebase Admin SDK verifies it (server-side only)
// 4. We mint a Supabase JWT signed with SUPABASE_JWT_SECRET
// 5. We set it as an httpOnly cookie (middleware reads this)
// 6. We also return it so the client can call Supabase directly (RLS)

import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";
import { SignJWT } from "jose";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const ONE_HOUR = 60 * 60;

// Initialise once — reused across warm Lambda invocations
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "1 m"), // 10 requests per minute per IP
  analytics: true,
  prefix: "rl:supabase-token",
});

export async function POST(req: NextRequest) {
  // ── Rate limit ────────────────────────────────────────────────────────────
  // Use CF-Connecting-IP (Cloudflare) → x-forwarded-for → "anonymous" fallback
  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "anonymous";

  const { success, limit, remaining, reset } = await ratelimit.limit(ip);

  if (!success) {
    return NextResponse.json(
      { error: "Too many requests — try again shortly." },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit":     String(limit),
          "X-RateLimit-Remaining": String(remaining),
          "X-RateLimit-Reset":     String(reset),
          "Retry-After":           String(Math.ceil((reset - Date.now()) / 1000)),
        },
      }
    );
  }

  // ── CSRF origin check ────────────────────────────────────────────────────
  const origin  = req.headers.get("origin");
  const allowed = process.env.NEXT_PUBLIC_APP_URL;
  if (allowed && origin !== allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // ── Token exchange ───────────────────────────────────────────────────────
  try {
    const { firebaseToken } = await req.json();

    if (!firebaseToken) {
      return NextResponse.json({ error: "No token provided" }, { status: 400 });
    }

    // Verify Firebase token with Admin SDK (Node.js runtime — not edge)
    const decoded = await adminAuth.verifyIdToken(firebaseToken);

    // Mint a Supabase-compatible JWT
    const secret = new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!);

    const supabaseToken = await new SignJWT({
      sub:          decoded.uid,
      role:         "authenticated",
      aud:          "authenticated",
      email:        decoded.email,
      name:         decoded.name,
      picture:      decoded.picture,
      firebase_uid: decoded.uid,
      provider:     "google",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(secret);

    const res = NextResponse.json({ supabaseToken });

    // Set httpOnly session cookie — middleware reads this for route protection
    res.cookies.set("sb-token", supabaseToken, {
      httpOnly: true,
      secure:   process.env.NODE_ENV === "production",
      sameSite: "strict",
      path:     "/",
      maxAge:   ONE_HOUR,
    });

    return res;
  } catch (error: any) {
    console.error("Token exchange error:", error.message);
    return NextResponse.json({ error: "Invalid Firebase token" }, { status: 401 });
  }
}