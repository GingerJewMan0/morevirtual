\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'db_rabino_virtual_dev' OR current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Migracion limitada a la base de Rabino Virtual de desarrollo.';
  END IF;
END $$;
CREATE SCHEMA rabvirtual_auth;
REVOKE ALL ON SCHEMA rabvirtual_auth FROM PUBLIC;
CREATE TABLE rabvirtual_auth.users (
  id uuid PRIMARY KEY,
  email text UNIQUE NOT NULL CHECK (email = lower(email) AND length(email)<=254),
  password_hash text NOT NULL CHECK (password_hash ~ '^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{128}$'),
  tier text NOT NULL DEFAULT 'free' CHECK (tier IN ('free','premium')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE rabvirtual_auth.sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  user_id uuid NOT NULL REFERENCES rabvirtual_auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  revoked_at timestamptz
);
CREATE INDEX sessions_user_idx ON rabvirtual_auth.sessions(user_id);
CREATE INDEX sessions_expiry_idx ON rabvirtual_auth.sessions(expires_at);
GRANT USAGE ON SCHEMA rabvirtual_auth TO rabino_virtual_dev;
GRANT SELECT, DELETE ON rabvirtual_auth.users TO rabino_virtual_dev;
GRANT INSERT (id,email,password_hash) ON rabvirtual_auth.users TO rabino_virtual_dev;
GRANT SELECT, DELETE ON rabvirtual_auth.sessions TO rabino_virtual_dev;
GRANT INSERT (token_hash,user_id,expires_at), UPDATE (revoked_at)
  ON rabvirtual_auth.sessions TO rabino_virtual_dev;
COMMIT;
