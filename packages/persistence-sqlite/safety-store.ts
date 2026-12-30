import type { DatabaseSync } from "node:sqlite";
import { SafetyError } from "../application/safety-sheets.ts";
import type { SafetyStore, SafetyTransaction } from "../application/safety-sheets.ts";
import type { Candidate, Outing, Participant, Profile, Snapshot } from "../domain/safety-sheet.ts";

type ProfileRow = { first_name: string; last_name: string; held_level: string | null; qualifications: string; last_caci: string | null; caci_valid_until: string | null; caci_validated_at: string | null };
function profile(row: ProfileRow): Profile {
  return { firstName: row.first_name, lastName: row.last_name, heldLevel: row.held_level,
    qualifications: JSON.parse(row.qualifications) as string[], lastCaci: row.last_caci,
    caciValidUntil: row.caci_valid_until, caciValidatedAt: row.caci_validated_at };
}
const profileFields = "m.first_name, m.last_name, m.held_level, m.qualifications, m.last_caci, m.caci_valid_until, m.caci_validated_at";

// Async application callbacks must not overlap transactions on one synchronous connection.
const pendingTransactions = new WeakMap<DatabaseSync, Promise<void>>();
async function serializeSafetyTransaction<T>(database: DatabaseSync, run: () => Promise<T>): Promise<T> {
  const previous = pendingTransactions.get(database) ?? Promise.resolve();
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  pendingTransactions.set(database, pending);
  await previous;
  try { return await run(); }
  finally {
    release();
    if (pendingTransactions.get(database) === pending) pendingTransactions.delete(database);
  }
}

export function sqliteSafetyStore(database: DatabaseSync): SafetyStore {
  return {
    async transact(outingId, run) {
      return serializeSafetyTransaction(database, async () => {
        database.exec("BEGIN IMMEDIATE");
        try {
          const outing = database.prepare(`SELECT id, director_id AS directorId, status, starts_on AS startsOn,
            reserved_device_id AS reservedDeviceId FROM outing WHERE id = ?`).get(outingId) as Outing | undefined;
          if (!outing) throw new SafetyError("not_found");

          const tx: SafetyTransaction = {
            outing,
            async sheet() {
              const sheet = database.prepare("SELECT revision FROM safety_sheet WHERE outing_id = ?").get(outingId) as { revision: number } | undefined;
              if (!sheet) return null;
              const rows = database.prepare(`SELECT id, member_id AS memberId, registration_id AS registrationId, origin, present, removed
                FROM safety_participant WHERE outing_id = ? ORDER BY id`).all(outingId) as unknown as Omit<Participant, "snapshots">[];
              const participants = rows.map(row => ({ ...row, present: row.present === null ? null : Boolean(row.present), removed: Boolean(row.removed),
                snapshots: database.prepare("SELECT contents FROM safety_snapshot WHERE participant_id = ? ORDER BY number").all(row.id)
                  .map(item => JSON.parse((item as { contents: string }).contents) as Snapshot),
              }));
              return { revision: sheet.revision, participants };
            },
            async registrations() {
              const rows = database.prepare(`SELECT r.id, r.member_id AS memberId, r.status, ${profileFields}
                FROM outing_registration r JOIN member m ON m.id = r.member_id WHERE r.outing_id = ? ORDER BY r.id`).all(outingId) as unknown as (ProfileRow & { id: string; memberId: string; status: Candidate["status"] })[];
              return rows.map(row => ({ id: row.id, memberId: row.memberId, status: row.status, profile: profile(row) }));
            },
            async findMember(id) {
              const row = database.prepare(`SELECT ${profileFields} FROM member m WHERE m.id = ?`).get(id) as ProfileRow | undefined;
              return row ? profile(row) : null;
            },
            async searchMembers(name) {
              return database.prepare(`SELECT id, first_name AS firstName, last_name AS lastName FROM member
                WHERE instr(lower(first_name || ' ' || last_name), lower(?)) > 0 OR instr(lower(last_name || ' ' || first_name), lower(?)) > 0
                ORDER BY last_name, first_name, id LIMIT 20`).all(name, name) as { id: string; firstName: string; lastName: string }[];
            },
            async receipt(actorId, key) {
              const row = database.prepare(`SELECT command_digest AS digest, revision FROM safety_mutation
                WHERE outing_id = ? AND actor_id = ? AND idempotency_key = ?`).get(outingId, actorId, key) as { digest: string; revision: number } | undefined;
              return row ? { digest: row.digest, result: { revision: row.revision } } : null;
            },
            async save({ sheet, changedParticipants, actorId, at, action, field, key, digest }) {
              database.prepare(`INSERT INTO safety_sheet (outing_id, revision) VALUES (?, ?)
                ON CONFLICT (outing_id) DO UPDATE SET revision = excluded.revision`).run(outingId, sheet.revision);
              for (const participant of changedParticipants) {
                database.prepare(`INSERT INTO safety_participant (id, outing_id, member_id, registration_id, origin, present, removed)
                  VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET registration_id = excluded.registration_id, removed = excluded.removed`)
                  .run(participant.id, outingId, participant.memberId, participant.registrationId, participant.origin,
                    participant.present === null ? null : Number(participant.present), Number(participant.removed));
                const number = participant.snapshots.length;
                database.prepare("INSERT INTO safety_snapshot (participant_id, number, contents) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
                  .run(participant.id, number, JSON.stringify(participant.snapshots[number - 1]));
              }
              database.prepare(`INSERT INTO safety_mutation
                (outing_id, revision, actor_id, occurred_at, action, field, participant_ids, idempotency_key, command_digest)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
                .run(outingId, sheet.revision, actorId, at, action, field, JSON.stringify(changedParticipants.map(p => p.id)), key, digest);
            },
          };
          const result = await run(tx);
          database.exec("COMMIT");
          return result;
        } catch (error) {
          database.exec("ROLLBACK");
          throw error;
        }
      });
    },
  };
}
