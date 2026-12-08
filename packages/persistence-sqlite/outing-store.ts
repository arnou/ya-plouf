import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Outing, OutingInput } from "../domain/outing.ts";
import type { OutingStore } from "../application/outings.ts";

const columns = `id, location, description, organizer, diving_director AS divingDirector,
  starts_on AS startsOn, meeting_time AS meetingTime, dive_time AS diveTime, capacity,
  registration_deadline AS registrationDeadline, status, director_id AS directorId, registration_token AS registrationToken`;

export function sqliteOutingStore(database: DatabaseSync): OutingStore {
  return {
    async list() {
      return database.prepare(`SELECT ${columns} FROM outing ORDER BY starts_on, id`).all() as unknown as Outing[];
    },
    async get(id) {
      return (database.prepare(`SELECT ${columns} FROM outing WHERE id = ?`).get(id) as unknown as Outing | undefined) ?? null;
    },
    async getByRegistrationToken(token) {
      return (database.prepare(`SELECT ${columns} FROM outing WHERE registration_token = ?`).get(token) as unknown as Outing | undefined) ?? null;
    },
    async create(id, input: OutingInput, directorId) {
      const token = randomUUID().replaceAll("-", "");
      database.prepare(`INSERT INTO outing (id, location, description, organizer, diving_director,
        starts_on, meeting_time, dive_time, capacity, registration_deadline, status, director_id, registration_token)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        id, input.location, input.description ?? null, input.organizer ?? null, input.divingDirector ?? null, input.startsOn,
        input.meetingTime, input.diveTime, input.capacity, input.registrationDeadline, input.status, directorId, token,
      );
      return (await this.get(id))!;
    },
    async update(id, input) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const result = database.prepare(`UPDATE outing SET location = ?, description = ?, organizer = ?, diving_director = ?,
          starts_on = ?, meeting_time = ?, dive_time = ?, capacity = ?, registration_deadline = ?, status = ? WHERE id = ?`)
          .run(input.location, input.description ?? null, input.organizer ?? null, input.divingDirector ?? null, input.startsOn,
            input.meetingTime, input.diveTime, input.capacity, input.registrationDeadline, input.status, id);
        if (!result.changes) { database.exec("COMMIT"); return null; }
        const capacity = input.capacity;
        const confirmed = (database.prepare("SELECT count(*) AS count FROM outing_member_registration WHERE outing_id = ? AND status = 'confirmed'").get(id) as { count: number }).count;
        const seats = capacity === null ? Number.MAX_SAFE_INTEGER : Math.max(capacity - confirmed, 0);
        const waiting = database.prepare("SELECT id FROM outing_member_registration WHERE outing_id = ? AND status = 'waitlisted' ORDER BY created_at, id").all(id) as { id: string }[];
        const promote = new Set(waiting.slice(0, seats).map(row => row.id));
        const updateStatus = database.prepare("UPDATE outing_member_registration SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?");
        const syncLegacy = database.prepare("UPDATE outing_registration SET status = ? WHERE id = ?");
        for (const row of waiting) {
          const status = promote.has(row.id) ? "confirmed" : "waitlisted";
          if (status === "confirmed") {
            updateStatus.run(status, row.id);
            syncLegacy.run(status, row.id);
          }
        }
        database.exec("COMMIT");
        return this.get(id);
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    async remove(id) {
      const exists = database.prepare("SELECT 1 FROM outing WHERE id = ?").get(id);
      if (!exists) return "not_found";
      const usage = database.prepare(`SELECT EXISTS (SELECT 1 FROM outing_registration WHERE outing_id = ?)
        OR EXISTS (SELECT 1 FROM safety_sheet WHERE outing_id = ?) AS used`).get(id, id) as { used: number };
      if (usage.used) return "used";
      const result = database.prepare("DELETE FROM outing WHERE id = ?").run(id);
      return result.changes ? "removed" : "not_found";
    },
  };
}
