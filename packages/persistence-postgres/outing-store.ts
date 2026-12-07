import type { Pool } from "pg";
import type { Outing, OutingInput } from "../domain/outing.ts";
import type { OutingStore } from "../application/outings.ts";

type Row = { id: string; location: string; description: string | null; organizer: string | null; diving_director: string | null; starts_on: string; meeting_time: string | null; dive_time: string | null; capacity: number | null; registration_deadline: string | null; status: Outing["status"]; director_id: string; registration_token: string };
function map(row: Row): Outing { return { id: row.id, location: row.location, description: row.description, organizer: row.organizer, divingDirector: row.diving_director, startsOn: row.starts_on, meetingTime: row.meeting_time, diveTime: row.dive_time, capacity: row.capacity, registrationDeadline: row.registration_deadline, status: row.status, directorId: row.director_id, registrationToken: row.registration_token }; }
const columns = "id, location, description, organizer, diving_director, to_char(starts_on, 'YYYY-MM-DD') AS starts_on, to_char(meeting_time, 'HH24:MI') AS meeting_time, to_char(dive_time, 'HH24:MI') AS dive_time, capacity, to_char(registration_deadline, 'YYYY-MM-DD') AS registration_deadline, status, director_id, registration_token";

export function postgresOutingStore(pool: Pool): OutingStore {
  return {
    async list() { const { rows } = await pool.query<Row>(`SELECT ${columns} FROM outing ORDER BY starts_on, id`); return rows.map(map); },
    async get(id) { const { rows } = await pool.query<Row>(`SELECT ${columns} FROM outing WHERE id = $1`, [id]); return rows[0] ? map(rows[0]) : null; },
    async getByRegistrationToken(token) { const { rows } = await pool.query<Row>(`SELECT ${columns} FROM outing WHERE registration_token = $1`, [token]); return rows[0] ? map(rows[0]) : null; },
    async create(id, input: OutingInput, directorId) {
      const { rows: [row] } = await pool.query<Row>(`INSERT INTO outing (id, location, description, organizer, diving_director, starts_on, meeting_time, dive_time, capacity, registration_deadline, status, director_id, registration_token) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING ${columns}`, [id, input.location, input.description, input.organizer, input.divingDirector, input.startsOn, input.meetingTime, input.diveTime, input.capacity, input.registrationDeadline, input.status, directorId, crypto.randomUUID().replaceAll("-", "")]);
      return map(row);
    },
    async update(id, input) {
      const { rows: [row] } = await pool.query<Row>(`UPDATE outing SET location = $2, description = $3, organizer = $4, diving_director = $5, starts_on = $6, meeting_time = $7, dive_time = $8, capacity = $9, registration_deadline = $10, status = $11 WHERE id = $1 RETURNING ${columns}`, [id, input.location, input.description, input.organizer, input.divingDirector, input.startsOn, input.meetingTime, input.diveTime, input.capacity, input.registrationDeadline, input.status]);
      if (row) {
        await pool.query(`
          WITH ranked AS (
            SELECT r.id, row_number() OVER (ORDER BY r.created_at, r.id) AS position
            FROM outing_member_registration r
            WHERE r.outing_id = $1 AND r.status = 'waitlisted'
          ), capacity_state AS (
            SELECT o.capacity, count(r.id) FILTER (WHERE r.status = 'confirmed') AS confirmed
            FROM outing o
            LEFT JOIN outing_member_registration r ON r.outing_id = o.id
            WHERE o.id = $1
            GROUP BY o.capacity
          )
          UPDATE outing_member_registration r
          SET status = 'confirmed', updated_at = now()
          FROM ranked, capacity_state
          WHERE r.id = ranked.id
            AND (capacity_state.capacity IS NULL OR ranked.position <= GREATEST(capacity_state.capacity - capacity_state.confirmed, 0))`, [id]);
        await pool.query(`
          UPDATE outing_registration old
          SET status = current.status
          FROM outing_member_registration current
          WHERE old.outing_id = $1 AND old.id = current.id AND current.status = 'confirmed'`, [id]);
      }
      return row ? map(row) : null;
    },
    async remove(id) {
      const { rows: [usage] } = await pool.query<{ used: boolean }>(`SELECT EXISTS (SELECT 1 FROM outing_registration WHERE outing_id = $1) OR EXISTS (SELECT 1 FROM safety_sheet WHERE outing_id = $1) AS used`, [id]);
      if (!usage) return "not_found";
      if (usage.used) return "used";
      const result = await pool.query("DELETE FROM outing WHERE id = $1", [id]);
      return result.rowCount ? "removed" : "not_found";
    },
  };
}
