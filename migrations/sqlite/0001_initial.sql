CREATE TABLE app_user (
  id TEXT PRIMARY KEY,
  email TEXT
);
CREATE UNIQUE INDEX app_user_email_unique ON app_user(lower(email)) WHERE email IS NOT NULL;

CREATE TABLE app_session (
  token_digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_user(id),
  expires_at TEXT NOT NULL
);

CREATE TABLE member (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  held_level TEXT,
  teaching_level TEXT,
  qualifications TEXT NOT NULL DEFAULT '[]',
  last_caci TEXT,
  caci_valid_until TEXT,
  caci_observations TEXT,
  caci_attachment_data TEXT,
  caci_attachment_name TEXT,
  caci_validated_at TEXT,
  caci_validated_by TEXT,
  photo_data TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE commission (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE commission_member (
  id TEXT PRIMARY KEY,
  commission_id TEXT NOT NULL REFERENCES commission(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES member(id),
  role TEXT NOT NULL DEFAULT 'Membre',
  joined_at TEXT NOT NULL,
  UNIQUE (commission_id, member_id)
);

CREATE TABLE outing (
  id TEXT PRIMARY KEY,
  director_id TEXT NOT NULL REFERENCES app_user(id),
  status TEXT NOT NULL CHECK (status IN ('draft','published','closed','preparing','in_progress','completed','archived','cancelled')),
  starts_on TEXT NOT NULL,
  reserved_device_id TEXT,
  location TEXT NOT NULL DEFAULT '',
  meeting_time TEXT,
  dive_time TEXT,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  registration_deadline TEXT,
  registration_token TEXT NOT NULL UNIQUE,
  description TEXT,
  organizer TEXT,
  diving_director TEXT
);

CREATE TABLE outing_registration (
  id TEXT PRIMARY KEY,
  outing_id TEXT NOT NULL REFERENCES outing(id),
  member_id TEXT NOT NULL REFERENCES member(id),
  status TEXT NOT NULL CHECK (status IN ('confirmed','waitlisted','cancelled')),
  UNIQUE (outing_id, member_id),
  UNIQUE (outing_id, id, member_id)
);

CREATE TABLE outing_registration_form (
  outing_id TEXT PRIMARY KEY REFERENCES outing(id) ON DELETE CASCADE,
  configuration TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE outing_member_registration (
  id TEXT PRIMARY KEY,
  outing_id TEXT NOT NULL REFERENCES outing(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES member(id),
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'waitlisted', 'cancelled')),
  answers TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (outing_id, member_id)
);

CREATE TABLE safety_sheet (
  outing_id TEXT PRIMARY KEY REFERENCES outing(id),
  revision INTEGER NOT NULL CHECK (revision > 0)
);
CREATE TABLE safety_participant (
  id TEXT PRIMARY KEY,
  outing_id TEXT NOT NULL REFERENCES safety_sheet(outing_id),
  member_id TEXT REFERENCES member(id),
  registration_id TEXT,
  origin TEXT NOT NULL CHECK (origin IN ('guest','member','registration')),
  present INTEGER CHECK (present IS NULL OR present IN (0, 1)),
  removed INTEGER NOT NULL CHECK (removed IN (0, 1)),
  UNIQUE (outing_id, member_id),
  FOREIGN KEY (outing_id, registration_id, member_id) REFERENCES outing_registration(outing_id, id, member_id),
  CHECK ((origin = 'guest') = (member_id IS NULL)),
  CHECK (origin <> 'registration' OR registration_id IS NOT NULL),
  CHECK (member_id IS NOT NULL OR registration_id IS NULL)
);
CREATE TABLE safety_snapshot (
  participant_id TEXT NOT NULL REFERENCES safety_participant(id),
  number INTEGER NOT NULL CHECK (number > 0),
  contents TEXT NOT NULL,
  PRIMARY KEY (participant_id, number)
);
CREATE TABLE safety_mutation (
  outing_id TEXT NOT NULL REFERENCES safety_sheet(outing_id),
  revision INTEGER NOT NULL,
  actor_id TEXT NOT NULL REFERENCES app_user(id),
  occurred_at TEXT NOT NULL,
  action TEXT NOT NULL,
  field TEXT,
  participant_ids TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  command_digest TEXT NOT NULL,
  PRIMARY KEY (outing_id, revision),
  UNIQUE (outing_id, actor_id, idempotency_key)
);
CREATE TABLE app_setting (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO app_user (id) VALUES ('00000000-0000-0000-0000-000000000001');
