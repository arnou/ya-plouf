CREATE TABLE IF NOT EXISTS app_setting (
  key text PRIMARY KEY,
  value text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
