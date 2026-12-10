import type { DatabaseSync } from "node:sqlite";
import type { Member, MemberStatus } from "../domain/member.ts";
import type { MemberStore } from "../application/members.ts";

type MemberRow = Omit<Member, "qualifications"> & { qualifications: string };

function map(row: MemberRow): Member {
  return { ...row, qualifications: JSON.parse(row.qualifications) as string[] };
}

const columns = `id, first_name AS firstName, last_name AS lastName, email, phone,
  held_level AS heldLevel, teaching_level AS teachingLevel, qualifications, last_caci AS lastCaci,
  caci_valid_until AS caciValidUntil, caci_observations AS caciObservations,
  caci_attachment_data AS caciAttachmentData, caci_attachment_name AS caciAttachmentName,
  caci_validated_at AS caciValidatedAt, caci_validated_by AS caciValidatedBy,
  photo_data AS photoData, status, created_at AS createdAt, updated_at AS updatedAt`;

export function sqliteMemberStore(database: DatabaseSync): MemberStore {
  return {
    async list(includeArchived, query) {
      const filters = [includeArchived ? "1 = 1" : "status = 'active'"];
      const parameters: string[] = [];
      if (query) {
        filters.push("(first_name LIKE ? COLLATE NOCASE OR last_name LIKE ? COLLATE NOCASE OR email LIKE ? COLLATE NOCASE)");
        const pattern = `%${query}%`;
        parameters.push(pattern, pattern, pattern);
      }
      return (database.prepare(`SELECT ${columns} FROM member WHERE ${filters.join(" AND ")} ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE, id`).all(...parameters) as unknown as MemberRow[]).map(map);
    },
    async get(id) {
      const row = database.prepare(`SELECT ${columns} FROM member WHERE id = ?`).get(id) as unknown as MemberRow | undefined;
      return row ? map(row) : null;
    },
    async create(id, input, now) {
      const { qualifications, ...fields } = input;
      database.prepare(`INSERT INTO member (
        id, first_name, last_name, email, phone, held_level, teaching_level, qualifications,
        last_caci, caci_valid_until, caci_observations, caci_attachment_data, caci_attachment_name,
        photo_data, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`)
        .run(id, fields.firstName, fields.lastName, fields.email, fields.phone, fields.heldLevel, fields.teachingLevel,
          JSON.stringify(qualifications), fields.lastCaci, fields.caciValidUntil, fields.caciObservations,
          fields.caciAttachmentData ?? null, fields.caciAttachmentName ?? null, fields.photoData, now, now);
      return (await this.get(id))!;
    },
    async update(id, input, now) {
      const { qualifications, ...fields } = input;
      const result = database.prepare(`UPDATE member SET
        first_name = ?, last_name = ?, email = ?, phone = ?, held_level = ?, teaching_level = ?, qualifications = ?,
        last_caci = ?, caci_valid_until = ?, caci_observations = ?, caci_attachment_data = ?, caci_attachment_name = ?,
        caci_validated_at = CASE WHEN last_caci IS NOT ? THEN NULL ELSE caci_validated_at END,
        caci_validated_by = CASE WHEN last_caci IS NOT ? THEN NULL ELSE caci_validated_by END,
        photo_data = ?, updated_at = ? WHERE id = ?`)
        .run(fields.firstName, fields.lastName, fields.email, fields.phone, fields.heldLevel, fields.teachingLevel,
          JSON.stringify(qualifications), fields.lastCaci, fields.caciValidUntil, fields.caciObservations,
          fields.caciAttachmentData ?? null, fields.caciAttachmentName ?? null, fields.lastCaci, fields.lastCaci,
          fields.photoData, now, id);
      return result.changes ? this.get(id) : null;
    },
    async setStatus(id, status: MemberStatus, now) {
      const result = database.prepare("UPDATE member SET status = ?, updated_at = ? WHERE id = ?").run(status, now, id);
      return result.changes ? this.get(id) : null;
    },
    async validateCaci(id, now, validatedBy) {
      const result = database.prepare(`UPDATE member SET caci_validated_at = ?, caci_validated_by = ?, updated_at = ?
        WHERE id = ? AND last_caci IS NOT NULL AND caci_valid_until IS NOT NULL`).run(now, validatedBy, now, id);
      return result.changes ? this.get(id) : null;
    },
  };
}
