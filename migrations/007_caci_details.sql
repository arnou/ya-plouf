ALTER TABLE member ADD COLUMN IF NOT EXISTS caci_valid_until date;
ALTER TABLE member ADD COLUMN IF NOT EXISTS caci_observations text;
