import { defaultRegistrationForm } from "../domain/registration.ts";
import type { Registration, RegistrationForm } from "../domain/registration.ts";
import type { RegistrationStore } from "../application/registrations.ts";
import { all, first, statement, type D1Database } from "./database.ts";

type Row = { id: string; outingId: string; memberId: string; status: Registration["status"]; answers: string; firstName: string; lastName: string; caciValidUntil: string | null; caciValidatedAt: string | null; heldLevel: string | null; teachingLevel: string | null; qualifications: string; photoData: string | null };
const columns = `r.id, r.outing_id AS outingId, r.member_id AS memberId, r.status, r.answers,
 m.first_name AS firstName, m.last_name AS lastName, m.caci_valid_until AS caciValidUntil, m.caci_validated_at AS caciValidatedAt,
 m.held_level AS heldLevel, m.teaching_level AS teachingLevel, m.qualifications, m.photo_data AS photoData`;
const map = (row: Row): Registration => ({
  id: row.id, outingId: row.outingId, memberId: row.memberId, status: row.status,
  answers: JSON.parse(row.answers) as Record<string, string>, firstName: row.firstName, lastName: row.lastName,
  caciValidUntil: row.caciValidUntil, caciValidatedAt: row.caciValidatedAt,
  memberProfile: { heldLevel: row.heldLevel, teachingLevel: row.teachingLevel, qualifications: JSON.parse(row.qualifications) as string[], photoData: row.photoData },
});

export function d1RegistrationStore(database: D1Database): RegistrationStore {
  return {
    async form(outingId) {
      const row = await first<{ configuration: string }>(database, "SELECT configuration FROM outing_registration_form WHERE outing_id = ?", outingId);
      return row ? JSON.parse(row.configuration) as RegistrationForm : defaultRegistrationForm;
    },
    async saveForm(outingId, form) {
      await statement(database, `INSERT INTO outing_registration_form (outing_id, configuration) VALUES (?, ?)
        ON CONFLICT (outing_id) DO UPDATE SET configuration = excluded.configuration, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`, outingId, JSON.stringify(form)).run();
      return form;
    },
    async list(outingId) {
      return (await all<Row>(database, `SELECT ${columns} FROM outing_member_registration r JOIN member m ON m.id = r.member_id
        WHERE r.outing_id = ? ORDER BY r.status, m.last_name, m.first_name`, outingId)).map(map);
    },
    async register(id, outingId, memberId, answers) {
      const now = new Date().toISOString();
      const registration = statement(database, `INSERT INTO outing_member_registration (id, outing_id, member_id, status, answers, created_at, updated_at)
        SELECT COALESCE((SELECT id FROM outing_member_registration WHERE outing_id = ? AND member_id = ?), ?), o.id, ?,
          CASE WHEN existing.status IS NOT NULL AND existing.status <> 'cancelled' THEN existing.status
            WHEN o.capacity IS NULL OR (SELECT count(*) FROM outing_member_registration WHERE outing_id = o.id AND status = 'confirmed') < o.capacity THEN 'confirmed'
            ELSE 'waitlisted' END,
          ?, ?, ? FROM outing o LEFT JOIN outing_member_registration existing ON existing.outing_id = o.id AND existing.member_id = ? WHERE o.id = ?
        ON CONFLICT (outing_id, member_id) DO UPDATE SET status = excluded.status, answers = excluded.answers, updated_at = excluded.updated_at`,
      outingId, memberId, id, memberId, JSON.stringify(answers), now, now, memberId, outingId);
      const legacy = statement(database, `INSERT INTO outing_registration (id, outing_id, member_id, status)
        SELECT id, outing_id, member_id, status FROM outing_member_registration WHERE outing_id = ? AND member_id = ?
        ON CONFLICT (outing_id, member_id) DO UPDATE SET status = excluded.status`, outingId, memberId);
      await database.batch([registration, legacy]);
      const row = await first<Row>(database, `SELECT ${columns} FROM outing_member_registration r JOIN member m ON m.id = r.member_id WHERE r.outing_id = ? AND r.member_id = ?`, outingId, memberId);
      if (!row) throw new Error("Sortie ou adhérent introuvable.");
      return map(row);
    },
  };
}
