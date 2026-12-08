import { randomUUID } from "node:crypto";
import type { Outing, OutingInput } from "../domain/outing.ts";
import type { OutingStore } from "../application/outings.ts";
import { all, first, statement, type D1Database } from "./database.ts";

const columns = `id, location, description, organizer, diving_director AS divingDirector, starts_on AS startsOn,
 meeting_time AS meetingTime, dive_time AS diveTime, capacity, registration_deadline AS registrationDeadline,
 status, director_id AS directorId, registration_token AS registrationToken`;

export function d1OutingStore(database: D1Database): OutingStore {
  return {
    async list() { return all<Outing>(database, `SELECT ${columns} FROM outing ORDER BY starts_on, id`); },
    async get(id) { return first<Outing>(database, `SELECT ${columns} FROM outing WHERE id = ?`, id); },
    async getByRegistrationToken(token) { return first<Outing>(database, `SELECT ${columns} FROM outing WHERE registration_token = ?`, token); },
    async create(id, input: OutingInput, directorId) {
      const token = randomUUID().replaceAll("-", "");
      await statement(database, `INSERT INTO outing (id, location, description, organizer, diving_director, starts_on,
        meeting_time, dive_time, capacity, registration_deadline, status, director_id, registration_token)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, input.location, input.description ?? null, input.organizer ?? null,
      input.divingDirector ?? null, input.startsOn, input.meetingTime, input.diveTime, input.capacity, input.registrationDeadline,
      input.status, directorId, token).run();
      return (await this.get(id))!;
    },
    async update(id, input) {
      const update = statement(database, `UPDATE outing SET location = ?, description = ?, organizer = ?, diving_director = ?,
        starts_on = ?, meeting_time = ?, dive_time = ?, capacity = ?, registration_deadline = ?, status = ? WHERE id = ?`,
      input.location, input.description ?? null, input.organizer ?? null, input.divingDirector ?? null, input.startsOn,
      input.meetingTime, input.diveTime, input.capacity, input.registrationDeadline, input.status, id);
      const promote = statement(database, `UPDATE outing_member_registration SET status = 'confirmed',
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN (
          SELECT id FROM outing_member_registration WHERE outing_id = ? AND status = 'waitlisted'
          ORDER BY created_at, id LIMIT max(0, COALESCE((SELECT capacity FROM outing WHERE id = ?), 2147483647) -
            (SELECT count(*) FROM outing_member_registration WHERE outing_id = ? AND status = 'confirmed'))
        )`, id, id, id);
      const sync = statement(database, `UPDATE outing_registration SET status = (
        SELECT r.status FROM outing_member_registration r WHERE r.id = outing_registration.id
      ) WHERE outing_id = ? AND EXISTS (SELECT 1 FROM outing_member_registration r WHERE r.id = outing_registration.id AND r.status = 'confirmed')`, id);
      await database.batch([update, promote, sync]);
      return this.get(id);
    },
    async remove(id) {
      const checks = await Promise.all([
        first(database, "SELECT 1 FROM outing WHERE id = ?", id),
        first(database, "SELECT 1 AS used WHERE EXISTS (SELECT 1 FROM outing_registration WHERE outing_id = ?) OR EXISTS (SELECT 1 FROM safety_sheet WHERE outing_id = ?)", id, id),
      ]);
      if (!checks[0]) return "not_found";
      if (checks[1]) return "used";
      const result = await statement(database, "DELETE FROM outing WHERE id = ?", id).run();
      return result.meta.changes ? "removed" : "not_found";
    },
  };
}
