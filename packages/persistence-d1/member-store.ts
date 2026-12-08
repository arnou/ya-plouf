import type { Member, MemberStatus } from "../domain/member.ts";
import type { MemberStore } from "../application/members.ts";
import { all, first, statement, type D1Database } from "./database.ts";

type MemberRow = Omit<Member, "qualifications"> & { qualifications: string };
const columns = `id, first_name AS firstName, last_name AS lastName, email, phone,
  held_level AS heldLevel, teaching_level AS teachingLevel, qualifications, last_caci AS lastCaci,
  caci_valid_until AS caciValidUntil, caci_observations AS caciObservations,
  caci_attachment_data AS caciAttachmentData, caci_attachment_name AS caciAttachmentName,
  caci_validated_at AS caciValidatedAt, caci_validated_by AS caciValidatedBy,
  photo_data AS photoData, status, created_at AS createdAt, updated_at AS updatedAt`;
const map = (row: MemberRow): Member => ({ ...row, qualifications: JSON.parse(row.qualifications) as string[] });

export function d1MemberStore(database: D1Database): MemberStore {
  return {
    async list(includeArchived, query) {
      const filters = [includeArchived ? "1 = 1" : "status = 'active'"];
      const params: string[] = [];
      if (query) {
        filters.push("(first_name LIKE ? COLLATE NOCASE OR last_name LIKE ? COLLATE NOCASE OR email LIKE ? COLLATE NOCASE)");
        const pattern = `%${query}%`;
        params.push(pattern, pattern, pattern);
      }
      return (await all<MemberRow>(database, `SELECT ${columns} FROM member WHERE ${filters.join(" AND ")} ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE, id`, ...params)).map(map);
    },
    async get(id) {
      const row = await first<MemberRow>(database, `SELECT ${columns} FROM member WHERE id = ?`, id);
      return row ? map(row) : null;
    },
    async create(id, input, now) {
      const f = input;
      await statement(database, `INSERT INTO member (id, first_name, last_name, email, phone, held_level, teaching_level,
        qualifications, last_caci, caci_valid_until, caci_observations, caci_attachment_data, caci_attachment_name,
        photo_data, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      id, f.firstName, f.lastName, f.email, f.phone, f.heldLevel, f.teachingLevel, JSON.stringify(f.qualifications), f.lastCaci,
      f.caciValidUntil, f.caciObservations, f.caciAttachmentData ?? null, f.caciAttachmentName ?? null, f.photoData, now, now).run();
      return (await this.get(id))!;
    },
    async update(id, input, now) {
      const f = input;
      const result = await statement(database, `UPDATE member SET first_name = ?, last_name = ?, email = ?, phone = ?,
        held_level = ?, teaching_level = ?, qualifications = ?, last_caci = ?, caci_valid_until = ?, caci_observations = ?,
        caci_attachment_data = ?, caci_attachment_name = ?,
        caci_validated_at = CASE WHEN last_caci IS NOT ? THEN NULL ELSE caci_validated_at END,
        caci_validated_by = CASE WHEN last_caci IS NOT ? THEN NULL ELSE caci_validated_by END,
        photo_data = ?, updated_at = ? WHERE id = ?`, f.firstName, f.lastName, f.email, f.phone, f.heldLevel, f.teachingLevel,
      JSON.stringify(f.qualifications), f.lastCaci, f.caciValidUntil, f.caciObservations, f.caciAttachmentData ?? null,
      f.caciAttachmentName ?? null, f.lastCaci, f.lastCaci, f.photoData, now, id).run();
      return result.meta.changes ? this.get(id) : null;
    },
    async setStatus(id, status: MemberStatus, now) {
      const result = await statement(database, "UPDATE member SET status = ?, updated_at = ? WHERE id = ?", status, now, id).run();
      return result.meta.changes ? this.get(id) : null;
    },
    async validateCaci(id, now, validatedBy) {
      const result = await statement(database, `UPDATE member SET caci_validated_at = ?, caci_validated_by = ?, updated_at = ?
        WHERE id = ? AND last_caci IS NOT NULL AND caci_valid_until IS NOT NULL`, now, validatedBy, now, id).run();
      return result.meta.changes ? this.get(id) : null;
    },
  };
}
