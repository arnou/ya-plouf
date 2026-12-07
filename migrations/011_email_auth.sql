ALTER TABLE app_user ADD COLUMN IF NOT EXISTS email text;
CREATE UNIQUE INDEX IF NOT EXISTS app_user_email_unique ON app_user (lower(email)) WHERE email IS NOT NULL;
