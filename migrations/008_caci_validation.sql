ALTER TABLE member ADD COLUMN IF NOT EXISTS caci_validated_at timestamptz;
ALTER TABLE member ADD COLUMN IF NOT EXISTS caci_validated_by text;
