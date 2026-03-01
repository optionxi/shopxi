// app/login/page.tsx
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import ThemeToggle from "@/components/ThemeToggle";

// useSearchParams must be inside a Suspense boundary in App Router
function LoginForm() {
  const { user, signInWithGoogle, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState("");

  const destination = searchParams.get("from") || "/dashboard";

  useEffect(() => {
    if (!loading && user) router.replace(destination);
  }, [user, loading, router, destination]);

  const handleSignIn = async () => {
    try {
      setSigning(true);
      setError("");
      await signInWithGoogle();
      router.replace(destination);
    } catch (e: any) {
      setError(e.message || "Sign-in failed. Please try again.");
      setSigning(false);
    }
  };

  if (loading) return <FullScreenLoader />;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "rgb(var(--bg))" }}>
      <header className="flex items-center justify-between px-6 py-5 max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: "rgb(var(--accent))" }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" fill="white" />
            </svg>
          </div>
          <span className="font-semibold text-sm tracking-tight" style={{ color: "rgb(var(--text))" }}>
            Acme
          </span>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div
            className="rounded-2xl p-8 animate-fade-up"
            style={{
              background: "rgb(var(--surface))",
              border: "1px solid rgb(var(--border))",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center mb-6"
              style={{ background: "rgb(var(--accent-subtle))" }}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path
                  d="M10 2C5.58 2 2 5.58 2 10s3.58 8 8 8 8-3.58 8-8-3.58-8-8-8Zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm0 11a6.99 6.99 0 0 1-5.5-2.68C5.63 11.95 7.72 11 10 11s4.37.95 5.5 2.32A6.99 6.99 0 0 1 10 16Z"
                  fill="rgb(var(--accent))"
                />
              </svg>
            </div>

            <h1 className="text-xl font-semibold mb-1" style={{ color: "rgb(var(--text))" }}>
              Welcome back
            </h1>
            <p className="text-sm mb-8" style={{ color: "rgb(var(--text-muted))" }}>
              Sign in to continue to your dashboard
            </p>

            <button
              onClick={handleSignIn}
              disabled={signing}
              className="w-full flex items-center justify-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                background: "rgb(var(--surface-2))",
                border: "1px solid rgb(var(--border))",
                color: "rgb(var(--text))",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "rgb(var(--accent))")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "rgb(var(--border))")}
            >
              {signing ? <Spinner /> : <GoogleIcon />}
              {signing ? "Signing in…" : "Continue with Google"}
            </button>

            {error && (
              <p className="mt-4 text-xs text-center" style={{ color: "#ef4444" }}>
                {error}
              </p>
            )}

            <p className="mt-6 text-xs text-center" style={{ color: "rgb(var(--text-muted))" }}>
              By signing in, you agree to our{" "}
              <a href="#" className="underline underline-offset-2" style={{ color: "rgb(var(--accent))" }}>Terms</a>{" "}
              and{" "}
              <a href="#" className="underline underline-offset-2" style={{ color: "rgb(var(--accent))" }}>Privacy Policy</a>.
            </p>
          </div>

          <p className="mt-4 text-xs text-center" style={{ color: "rgb(var(--text-muted))" }}>
            Secured with Firebase Auth + Supabase RLS
          </p>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <LoginForm />
    </Suspense>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18">
      <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4" />
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853" />
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05" />
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4 31.4" />
    </svg>
  );
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "rgb(var(--bg))" }}>
      <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4 31.4" />
      </svg>
    </div>
  );
}