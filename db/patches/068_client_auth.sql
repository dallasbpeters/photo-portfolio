-- Client sign-in with Better Auth (api/_lib/clientAuth.ts): the tables it
-- keeps, named apart from Neon Auth's (neon_auth schema) and from the site's
-- own users table. A client account is made by the admin, when a collection
-- is shared with them; Better Auth never lets a stranger sign up.
--
-- Columns are Better Auth's own names, quoted, as its Postgres adapter
-- writes them (better-auth/db getAuthTables).
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS client_auth_user (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL,
  image text,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS client_auth_session (
  id text PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES client_auth_user (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS client_auth_session_user
  ON client_auth_session ("userId");

CREATE TABLE IF NOT EXISTS client_auth_account (
  id text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES client_auth_user (id) ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS client_auth_account_user
  ON client_auth_account ("userId");

CREATE TABLE IF NOT EXISTS client_auth_verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS client_auth_verification_identifier
  ON client_auth_verification (identifier);
