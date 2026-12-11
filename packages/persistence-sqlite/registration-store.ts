import type { DatabaseSync } from "node:sqlite";
import { defaultRegistrationForm } from "../domain/registration.ts";
import type { Registration, RegistrationForm } from "../domain/registration.ts";
import type { RegistrationStore } from "../application/registrations.ts";

type Row = { id: string; outingId: string; memberId: string; status: Registration["status"]; answers: string; firstName: string; lastName: string; caciValidUntil: string | null; caciValidatedAt: string | null; heldLevel: string | null; teachingLevel: string | null; qualifications: string; photoData: string | null };
const columns = `r.id, r.outing_id AS outingId, r.member_id AS memberId, r.status, r.answers,
  m.first_name AS firstName, m.last_name AS lastName, m.caci_valid_until AS caciValidUntil, m.caci_validated_at AS caciValidatedAt,
  m.held_level AS heldLevel, m.teaching_level AS teachingLevel, m.qualifications, m.photo_data AS photoData`;
function map(row: Row): Registration {
  return {
    id: row.id, outingId: row.outingId, memberId: row.memberId, status: row.status,
    answers: JSON.parse(row.answers) as Record<string, string>, firstName: row.firstName, lastName: row.lastName,
    caciValidUntil: row.caciValidUntil, caciValidatedAt: row.caciValidatedAt,
    memberProfile: { heldLevel: row.heldLevel, teachingLevel: row.teachingLevel, qualifications: JSON.parse(row.qualifications) as string[], photoData: row.photoData },
  };
}

export function sqliteRegistrationStore(database: DatabaseSync): RegistrationStore {
  return {
    async form(outingId) {
      const row = database.prepare("SELECT configuration FROM outing_registration_form WHERE outing_id = ?").get(outingId) as { configuration: string } | undefined;
      return row ? JSON.parse(row.configuration) as RegistrationForm : defaultRegistrationForm;
    },
    async saveForm(outingId, form) {
      database.prepare(`INSERT INTO outing_registration_form (outing_id, configuration) VALUES (?, ?)
        ON CONFLICT (outing_id) DO UPDATE SET configuration = excluded.configuration, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`)
        .run(outingId, JSON.stringify(form));
      return form;
    },
    async list(outingId) {
      return (database.prepare(`SELECT ${columns} FROM outing_member_registration r JOIN member m ON m.id = r.member_id
        WHERE r.outing_id = ? ORDER BY r.status, m.last_name, m.first_name`).all(outingId) as unknown as Row[]).map(map);
    },
    async register(id, outingId, memberId, answers) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const outing = database.prepare("SELECT capacity FROM outing WHERE id = ?").get(outingId) as { capacity: number | null } | undefined;
        if (!outing) throw new Error("Sortie introuvable.");
        const existing = database.prepare("SELECT id, status FROM outing_member_registration WHERE outing_id = ? AND member_id = ?").get(outingId, memberId) as { id: string; status: Registration["status"] } | undefined;
        const confirmedCount = (database.prepare("SELECT count(*) AS count FROM outing_member_registration WHERE outing_id = ? AND status = 'confirmed'").get(outingId) as { count: number }).count;
        const nextStatus: Registration["status"] = outing.capacity === null || confirmedCount < outing.capacity ? "confirmed" : "waitlisted";
        const registrationId = existing?.id ?? id;
        const status = existing && existing.status !== "cancelled" ? existing.status : nextStatus;
        const timestamp = new Date().toISOString();
        database.prepare(`INSERT INTO outing_member_registration (id, outing_id, member_id, status, answers, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (outing_id, member_id) DO UPDATE SET status = excluded.status, answers = excluded.answers, updated_at = excluded.updated_at`)
          .run(registrationId, outingId, memberId, status, JSON.stringify(answers), timestamp, timestamp);
        database.prepare(`INSERT INTO outing_registration (id, outing_id, member_id, status) VALUES (?, ?, ?, ?)
          ON CONFLICT (outing_id, member_id) DO UPDATE SET status = excluded.status`).run(registrationId, outingId, memberId, status);
        const row = database.prepare(`SELECT ${columns} FROM outing_member_registration r JOIN member m ON m.id = r.member_id WHERE r.id = ?`).get(registrationId) as unknown as Row;
        database.exec("COMMIT");
        return map(row);
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
