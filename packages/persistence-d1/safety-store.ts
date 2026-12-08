import { SafetyError } from "../application/safety-sheets.ts";
import type { SafetyStore, SafetyTransaction } from "../application/safety-sheets.ts";
import type { Candidate, Outing, Participant, Profile, Snapshot } from "../domain/safety-sheet.ts";
import { all, first, statement, type D1Database } from "./database.ts";

type ProfileRow = { first_name: string; last_name: string; held_level: string | null; qualifications: string; last_caci: string | null; caci_valid_until: string | null; caci_validated_at: string | null };
type ParticipantRow = { id: string; memberId: string | null; registrationId: string | null; origin: Participant["origin"]; present: number | null; removed: number };
const profileFields = "m.first_name, m.last_name, m.held_level, m.qualifications, m.last_caci, m.caci_valid_until, m.caci_validated_at";
const mapProfile = (row: ProfileRow): Profile => ({ firstName: row.first_name, lastName: row.last_name, heldLevel: row.held_level,
  qualifications: JSON.parse(row.qualifications) as string[], lastCaci: row.last_caci, caciValidUntil: row.caci_valid_until,
  caciValidatedAt: row.caci_validated_at });

export function d1SafetyStore(database: D1Database): SafetyStore {
  return {
    async transact(outingId, run) {
      const outing = await first<Outing>(database, `SELECT id, director_id AS directorId, status, starts_on AS startsOn,
        reserved_device_id AS reservedDeviceId FROM outing WHERE id = ?`, outingId);
      if (!outing) throw new SafetyError("not_found");
      let expectedRevision = 0;
      const tx: SafetyTransaction = {
        outing,
        async sheet() {
          const sheet = await first<{ revision: number }>(database, "SELECT revision FROM safety_sheet WHERE outing_id = ?", outingId);
          expectedRevision = sheet?.revision ?? 0;
          if (!sheet) return null;
          const rows = await all<ParticipantRow>(database,
            `SELECT id, member_id AS memberId, registration_id AS registrationId, origin, present, removed FROM safety_participant WHERE outing_id = ? ORDER BY id`, outingId);
          const participants = await Promise.all(rows.map(async row => ({ ...row, present: row.present === null ? null : Boolean(row.present),
            removed: Boolean(row.removed), snapshots: (await all<{ contents: string }>(database,
              "SELECT contents FROM safety_snapshot WHERE participant_id = ? ORDER BY number", row.id)).map(value => JSON.parse(value.contents) as Snapshot) })));
          return { revision: sheet.revision, participants };
        },
        async registrations() {
          const rows = await all<ProfileRow & { id: string; memberId: string; status: Candidate["status"] }>(database,
            `SELECT r.id, r.member_id AS memberId, r.status, ${profileFields} FROM outing_registration r JOIN member m ON m.id = r.member_id WHERE r.outing_id = ? ORDER BY r.id`, outingId);
          return rows.map(row => ({ id: row.id, memberId: row.memberId, status: row.status, profile: mapProfile(row) }));
        },
        async findMember(id) {
          const row = await first<ProfileRow>(database, `SELECT ${profileFields} FROM member m WHERE m.id = ?`, id);
          return row ? mapProfile(row) : null;
        },
        async searchMembers(name) {
          return all(database, `SELECT id, first_name AS firstName, last_name AS lastName FROM member
            WHERE instr(lower(first_name || ' ' || last_name), lower(?)) > 0 OR instr(lower(last_name || ' ' || first_name), lower(?)) > 0
            ORDER BY last_name, first_name, id LIMIT 20`, name, name);
        },
        async receipt(actorId, key) {
          const row = await first<{ digest: string; revision: number }>(database, `SELECT command_digest AS digest, revision FROM safety_mutation
            WHERE outing_id = ? AND actor_id = ? AND idempotency_key = ?`, outingId, actorId, key);
          return row ? { digest: row.digest, result: { revision: row.revision } } : null;
        },
        async save({ sheet, changedParticipants, actorId, at, action, field, key, digest }) {
          const revision = sheet.revision;
          const writes = [
            statement(database, `INSERT INTO safety_sheet (outing_id, revision) VALUES (?, ?)
              ON CONFLICT (outing_id) DO UPDATE SET revision = excluded.revision WHERE safety_sheet.revision = ?`, outingId, revision, expectedRevision),
            statement(database, `INSERT INTO safety_mutation (outing_id, revision, actor_id, occurred_at, action, field, participant_ids, idempotency_key, command_digest)
              SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM safety_sheet WHERE outing_id = ? AND revision = ?)
              AND NOT EXISTS (SELECT 1 FROM safety_mutation WHERE outing_id = ? AND revision = ?)`,
            outingId, revision, actorId, at, action, field, JSON.stringify(changedParticipants.map(p => p.id)), key, digest,
            outingId, revision, outingId, revision),
          ];
          for (const p of changedParticipants) {
            writes.push(statement(database, `INSERT INTO safety_participant (id, outing_id, member_id, registration_id, origin, present, removed)
              SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM safety_mutation WHERE outing_id = ? AND revision = ? AND actor_id = ? AND idempotency_key = ?)
              ON CONFLICT (id) DO UPDATE SET registration_id = excluded.registration_id, removed = excluded.removed`,
            p.id, outingId, p.memberId, p.registrationId, p.origin, p.present === null ? null : Number(p.present), Number(p.removed),
            outingId, revision, actorId, key));
            const number = p.snapshots.length;
            writes.push(statement(database, `INSERT INTO safety_snapshot (participant_id, number, contents)
              SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM safety_mutation WHERE outing_id = ? AND revision = ? AND actor_id = ? AND idempotency_key = ?)
              ON CONFLICT DO NOTHING`, p.id, number, JSON.stringify(p.snapshots[number - 1]), outingId, revision, actorId, key));
          }
          let results;
          try {
            results = await database.batch(writes);
          } catch (error) {
            const existing = await first<{ digest: string }>(database, `SELECT command_digest AS digest FROM safety_mutation
              WHERE outing_id = ? AND actor_id = ? AND idempotency_key = ?`, outingId, actorId, key);
            if (existing?.digest === digest) return;
            if (existing) throw new SafetyError("key_reused");
            throw error;
          }
          if (!results[1]?.meta.changes) {
            const existing = await first<{ digest: string }>(database, `SELECT command_digest AS digest FROM safety_mutation
              WHERE outing_id = ? AND actor_id = ? AND idempotency_key = ?`, outingId, actorId, key);
            if (existing?.digest === digest) return;
            if (existing) throw new SafetyError("key_reused");
            throw new SafetyError("stale");
          }
        },
      };
      return run(tx);
    },
  };
}
