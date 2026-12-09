ALTER TABLE app_user ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member'));
CREATE TABLE auth_session (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX auth_session_user_id_idx ON auth_session(user_id);

CREATE TABLE auth_account (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  access_token text,
  refresh_token text,
  id_token text,
  token_type text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX auth_account_user_id_idx ON auth_account(user_id);
CREATE UNIQUE INDEX auth_account_provider_account_id_unique ON auth_account(provider_id, account_id);

CREATE TABLE auth_verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz,
  updated_at timestamptz
);
CREATE INDEX auth_verification_identifier_idx ON auth_verification(identifier);

CREATE TABLE member_account (
  member_id uuid PRIMARY KEY REFERENCES member(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  linked_at timestamptz NOT NULL,
  linked_by uuid REFERENCES app_user(id),
  invitation_id text UNIQUE
);
CREATE INDEX member_account_user_id_idx ON member_account(user_id);

CREATE TABLE member_invitation (
  token_digest text PRIMARY KEY,
  member_id uuid NOT NULL REFERENCES member(id) ON DELETE CASCADE,
  target_email text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  created_by uuid NOT NULL REFERENCES app_user(id),
  used_at timestamptz,
  used_by uuid REFERENCES app_user(id)
);
CREATE INDEX member_invitation_member_id_idx ON member_invitation(member_id);
