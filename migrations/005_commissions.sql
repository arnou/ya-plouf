CREATE TABLE IF NOT EXISTS commission (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS commission_member (
  id uuid PRIMARY KEY,
  commission_id uuid NOT NULL REFERENCES commission(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES member(id),
  role text NOT NULL DEFAULT 'Membre',
  joined_at timestamptz NOT NULL,
  UNIQUE (commission_id, member_id)
);
