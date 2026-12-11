import type { Pool } from "pg";
import { defaultRegistrationForm } from "../domain/registration.ts";
import type { Registration, RegistrationForm } from "../domain/registration.ts";
import type { RegistrationStore } from "../application/registrations.ts";

type Row = { id: string; outing_id: string; member_id: string; status: Registration["status"]; answers: Record<string, string>; first_name: string; last_name: string; caci_valid_until: string | null; caci_validated_at: string | null; held_level: string | null; teaching_level: string | null; qualifications: string[]; photo_data: string | null };
const columns = "r.id, r.outing_id, r.member_id, r.status, r.answers, m.first_name, m.last_name, to_char(m.caci_valid_until, 'YYYY-MM-DD') AS caci_valid_until, m.caci_validated_at, m.held_level, m.teaching_level, m.qualifications, m.photo_data";
function map(row: Row): Registration {
  return {
    id: row.id, outingId: row.outing_id, memberId: row.member_id, status: row.status,
    answers: row.answers, firstName: row.first_name, lastName: row.last_name,
    caciValidUntil: row.caci_valid_until, caciValidatedAt: row.caci_validated_at,
    memberProfile: { heldLevel: row.held_level, teachingLevel: row.teaching_level, qualifications: row.qualifications, photoData: row.photo_data },
  };
}

export function postgresRegistrationStore(pool: Pool): RegistrationStore {
  return {
    async form(outingId) {
      const { rows: [row] } = await pool.query<{ configuration: RegistrationForm }>("SELECT configuration FROM outing_registration_form WHERE outing_id = $1", [outingId]);
      return row?.configuration ?? defaultRegistrationForm;
    },
    async saveForm(outingId, form) {
      const { rows: [row] } = await pool.query<{ configuration: RegistrationForm }>(
        `INSERT INTO outing_registration_form (outing_id, configuration) VALUES ($1, $2)
         ON CONFLICT (outing_id) DO UPDATE SET configuration = EXCLUDED.configuration, updated_at = now()
         RETURNING configuration`, [outingId, form]);
      return row.configuration;
    },
    async list(outingId) {
      const { rows } = await pool.query<Row>(`SELECT ${columns} FROM outing_member_registration r JOIN member m ON m.id = r.member_id WHERE r.outing_id = $1 ORDER BY r.status, m.last_name, m.first_name`, [outingId]);
      return rows.map(map);
    },
    async register(id, outingId, memberId, answers) {
      const client = await pool.connect();
      await client.query("BEGIN");
      try {
        const { rows: [saved] } = await client.query<{ id: string; status: Registration["status"] }>(
          `INSERT INTO outing_member_registration (id, outing_id, member_id, status, answers)
           VALUES ($1, $2, $3, CASE WHEN (SELECT capacity FROM outing WHERE id = $2) IS NULL OR (SELECT count(*) FROM outing_member_registration WHERE outing_id = $2 AND status = 'confirmed') < (SELECT capacity FROM outing WHERE id = $2) THEN 'confirmed' ELSE 'waitlisted' END, $4)
           ON CONFLICT (outing_id, member_id) DO UPDATE SET status = CASE WHEN outing_member_registration.status = 'cancelled' THEN EXCLUDED.status ELSE outing_member_registration.status END, answers = EXCLUDED.answers, updated_at = now()
           RETURNING id, status`, [id, outingId, memberId, answers]);
        await client.query(
          `INSERT INTO outing_registration (id, outing_id, member_id, status) VALUES ($1, $2, $3, $4)
           ON CONFLICT (outing_id, member_id) DO UPDATE SET status = EXCLUDED.status`, [saved.id, outingId, memberId, saved.status],
        );
        const { rows: [row] } = await client.query<Row>(`SELECT ${columns} FROM outing_member_registration r JOIN member m ON m.id = r.member_id WHERE r.id = $1`, [saved.id]);
        await client.query("COMMIT");
        return map(row);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
