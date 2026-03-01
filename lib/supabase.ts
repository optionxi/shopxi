// lib/supabase.ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * Creates a Supabase client authenticated with a custom JWT minted from Firebase UID.
 * This allows RLS policies to use auth.uid() = firebase_uid.
 * No service role key needed on the client.
 */
export function createAuthenticatedSupabaseClient(supabaseToken: string) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${supabaseToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// Unauthenticated client for public reads
export const supabase = createClient(supabaseUrl, supabaseAnonKey);