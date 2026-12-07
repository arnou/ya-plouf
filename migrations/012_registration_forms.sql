ALTER TABLE outing ADD COLUMN IF NOT EXISTS registration_token text;
UPDATE outing SET registration_token = md5(random()::text || clock_timestamp()::text || id::text)
WHERE registration_token IS NULL;
ALTER TABLE outing ALTER COLUMN registration_token SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS outing_registration_token_idx ON outing (registration_token);

CREATE TABLE IF NOT EXISTS outing_registration_form (
  outing_id uuid PRIMARY KEY REFERENCES outing(id) ON DELETE CASCADE,
  configuration jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outing_member_registration (
  id uuid PRIMARY KEY,
  outing_id uuid NOT NULL REFERENCES outing(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES member(id),
  status text NOT NULL CHECK (status IN ('confirmed', 'waitlisted', 'cancelled')),
  answers jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outing_id, member_id)
);
