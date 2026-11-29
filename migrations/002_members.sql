ALTER TABLE member ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE member ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE member ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
ALTER TABLE member ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE member ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE member DROP CONSTRAINT IF EXISTS member_status_check;
ALTER TABLE member ADD CONSTRAINT member_status_check CHECK (status IN ('active', 'archived'));
