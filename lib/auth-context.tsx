// lib/auth-context.tsx
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import {
  User,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { auth, googleProvider } from "./firebase";
import { createAuthenticatedSupabaseClient } from "./supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

interface AuthState {
  user: User | null;
  supabaseToken: string | null;
  supabase: SupabaseClient | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  supabaseToken: null,
  supabase: null,
  loading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [supabaseToken, setSupabaseToken] = useState<string | null>(null);
  const [supabaseClient, setSupabaseClient] = useState<SupabaseClient | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();


  // Exchange Firebase ID token → Supabase JWT
  // The API route ALSO sets an httpOnly cookie for middleware auth
  
  const exchangeToken = useCallback(async (firebaseUser: User) => {
    try {
      const firebaseToken = await firebaseUser.getIdToken();
      const res = await fetch("/api/auth/supabase-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firebaseToken }),
      });
      if (!res.ok) throw new Error("Token exchange failed");
      const { supabaseToken } = await res.json();
      setSupabaseToken(supabaseToken);
      setSupabaseClient(createAuthenticatedSupabaseClient(supabaseToken));
      return supabaseToken;
    } catch (err) {
      console.error("Supabase token exchange error:", err);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const firebaseToken = await firebaseUser.getIdToken(/* forceRefresh */ true);
        await exchangeToken(firebaseUser);
      } else {
        setSupabaseToken(null);
        setSupabaseClient(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [exchangeToken]);

  // Proactively refresh the Supabase JWT before it expires (~55 min)
  // This also refreshes the httpOnly cookie so middleware stays happy
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => exchangeToken(user), 55 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user, exchangeToken]);

  const signInWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    await exchangeToken(result.user);
  };

  const signOut = async () => {
    // 1. Clear Firebase session
    await firebaseSignOut(auth);
    // 2. Clear httpOnly cookie via API (client JS can't touch httpOnly cookies)
    await fetch("/api/auth/signout", { method: "POST" });
    // 3. Clear client state
    setSupabaseToken(null);
    setSupabaseClient(null);
    setUser(null);
    // 4. Redirect — middleware will also enforce this going forward
    router.replace("/login");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        supabaseToken,
        supabase: supabaseClient,
        loading,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);