ALTER TABLE app_user ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE app_user ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE app_user ADD COLUMN image TEXT;
ALTER TABLE app_user ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE app_user ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
ALTER TABLE app_user ADD COLUMN role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member'));
UPDATE app_user SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';

CREATE TABLE auth_session (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX auth_session_user_id_idx ON auth_session(user_id);

CREATE TABLE auth_account (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  access_token TEXT,
  refresh_token TEXT,
  id_token TEXT,
  token_type TEXT,
  access_token_expires_at TEXT,
  refresh_token_expires_at TEXT,
  scope TEXT,
  password TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX auth_account_user_id_idx ON auth_account(user_id);
CREATE UNIQUE INDEX auth_account_provider_account_id_unique ON auth_account(provider_id, account_id);

CREATE TABLE auth_verification (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX auth_verification_identifier_idx ON auth_verification(identifier);

CREATE TABLE member_account (
  member_id TEXT PRIMARY KEY REFERENCES member(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  linked_at TEXT NOT NULL,
  linked_by TEXT REFERENCES app_user(id),
  invitation_id TEXT UNIQUE
);
CREATE INDEX member_account_user_id_idx ON member_account(user_id);

CREATE TABLE member_invitation (
  token_digest TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES member(id) ON DELETE CASCADE,
  target_email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES app_user(id),
  used_at TEXT,
  used_by TEXT REFERENCES app_user(id)
);
CREATE INDEX member_invitation_member_id_idx ON member_invitation(member_id);
