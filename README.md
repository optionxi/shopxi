# Firebase + Supabase Auth — Next.js App Router

## Auth Flow

```
User clicks "Sign in with Google"
    ↓
Firebase handles Google OAuth (popup)
    ↓
Client gets Firebase ID Token
    ↓
POST /api/auth/supabase-token          ← Node.js runtime (not edge)
    ↓  Firebase Admin verifies token
    ↓  Mint Supabase JWT (SUPABASE_JWT_SECRET)
    ↓  Set httpOnly cookie: sb-token
    ↓
Middleware (Edge) reads sb-token        ← runs before every request
    ↓  jwtVerify() with SUPABASE_JWT_SECRET (jose — edge safe)
    ↓  Invalid/missing → redirect /login?from=...
    ↓
Client calls Supabase with Bearer token
    ↓
RLS: auth.uid()::text = firebase_uid ✅
```

## Why no service role key needed

Supabase trusts any HS256 JWT signed with its `JWT Secret`.
We mint our own with `sub = firebase_uid` → `auth.uid()` returns the Firebase UID.
The anon key + RLS is all you need client-side.

## Why middleware works on the Edge

Firebase Admin SDK is Node.js only — can't run on Edge.
But we control the Supabase JWT we mint, so we verify *that* in middleware using
`jose` (100% edge-compatible). No Firebase Admin needed in middleware.

## Setup

### 1. Firebase
- Create project → enable **Google Sign-in** (Authentication → Sign-in method)  
- Add `localhost` to Authorized domains  
- Project Settings → Service Accounts → Generate new private key (for Admin SDK)

### 2. Supabase
- Create project  
- JWT Secret: Settings → API → JWT Secret  
- Run `supabase-migration.sql` in SQL Editor

### 3. Environment variables

Copy `.env.local.example` → `.env.local`:

| Variable | Source |
|---|---|
| `NEXT_PUBLIC_FIREBASE_*` | Firebase Console → Project Settings → General |
| `FIREBASE_ADMIN_PROJECT_ID` | Service account JSON → `project_id` |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Service account JSON → `client_email` |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Service account JSON → `private_key` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `SUPABASE_JWT_SECRET` | Supabase → Settings → API → JWT Secret |

### 4. Run

```bash
npm install
npm run dev
```

## File structure

```
middleware.ts                              ← 🛡️ Edge route guard (jose JWT verify)
app/
  api/auth/
    supabase-token/route.ts               ← 🔑 Token exchange + set cookie
    signout/route.ts                      ← 🚪 Clear cookie on sign-out
  login/page.tsx
  dashboard/page.tsx
  layout.tsx
  globals.css
  page.tsx                                ← redirects to /login
components/
  ThemeToggle.tsx
lib/
  auth-context.tsx                        ← useAuth() hook
  firebase.ts                             ← Firebase client SDK
  firebase-admin.ts                       ← Firebase Admin (server only)
  supabase.ts                             ← Supabase client factory
supabase-migration.sql                    ← Run in Supabase SQL editor
.env.local.example
```

## Security properties

| What | Exposed to client? | Why safe |
|---|---|---|
| `FIREBASE_ADMIN_PRIVATE_KEY` | ❌ No | Server only |
| `SUPABASE_JWT_SECRET` | ❌ No | Server only |
| `NEXT_PUBLIC_FIREBASE_*` | ✅ Yes | Designed to be public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ Yes | RLS enforces row-level access |
| `sb-token` cookie | ❌ httpOnly | JS can't read it; middleware can |


## Install Upstash Redis for ratelimit
```bash
npm install @upstash/ratelimit @upstash/redis
```