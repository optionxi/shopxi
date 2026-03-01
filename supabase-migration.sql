-- =============================================================
-- Supabase Migration — Firebase Auth compatible
-- Run in: Supabase Dashboard → SQL Editor
-- =============================================================

-- Clean up previous attempts
DROP POLICY IF EXISTS "profiles: own row only" ON profiles;
DROP POLICY IF EXISTS "notes: own notes only"  ON notes;
DROP TABLE IF EXISTS notes    CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;
DROP FUNCTION IF EXISTS public.get_firebase_uid();

-- Helper function in PUBLIC schema (auth schema is locked)
-- Reads the firebase_uid custom claim from the JWT
CREATE OR REPLACE FUNCTION public.get_firebase_uid()
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT auth.jwt()->>'firebase_uid'
$$;

-- Tables — TEXT primary key to hold Firebase UID strings
CREATE TABLE profiles (
  id           TEXT        PRIMARY KEY,
  display_name TEXT,
  email        TEXT,
  avatar_url   TEXT,
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE notes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    TEXT        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content    TEXT        NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes    ENABLE ROW LEVEL SECURITY;

-- RLS Policies — use public.get_firebase_uid() to read custom JWT claim
CREATE POLICY "profiles: own row only"
  ON profiles FOR ALL
  USING     (public.get_firebase_uid() = id)
  WITH CHECK(public.get_firebase_uid() = id);

CREATE POLICY "notes: own notes only"
  ON notes FOR ALL
  USING     (public.get_firebase_uid() = user_id)
  WITH CHECK(public.get_firebase_uid() = user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();