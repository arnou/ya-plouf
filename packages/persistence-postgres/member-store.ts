import type { Pool } from "pg";
import type { Member, MemberStatus } from "../domain/member.ts";
import type { MemberStore } from "../application/members.ts";

type MemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  held_level: string | null;
  teaching_level: string | null;
  qualifications: string[];
  last_caci: string | null;
  caci_valid_until: string | null;
  caci_observations: string | null;
  caci_attachment_data: string | null;
  caci_attachment_name: string | null;
  caci_validated_at: string | null;
  caci_validated_by: string | null;
  photo_data: string | null;
  status: MemberStatus;
  created_at: string;
  updated_at: string;
};

function map(row: MemberRow): Member {
  return {
    id: row.id, firstName: row.first_name, lastName: row.last_name, email: row.email, phone: row.phone,
    heldLevel: row.held_level, teachingLevel: row.teaching_level, qualifications: row.qualifications, lastCaci: row.last_caci,
    caciValidUntil: row.caci_valid_until, caciObservations: row.caci_observations,
    caciAttachmentData: row.caci_attachment_data, caciAttachmentName: row.caci_attachment_name,
    caciValidatedAt: row.caci_validated_at, caciValidatedBy: row.caci_validated_by, photoData: row.photo_data,
    status: row.status, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

const listColumns = "id, first_name, last_name, email, phone, held_level, teaching_level, qualifications, to_char(last_caci, 'YYYY-MM-DD') AS last_caci, to_char(caci_valid_until, 'YYYY-MM-DD') AS caci_valid_until, caci_observations, caci_attachment_name, to_char(caci_validated_at, 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS caci_validated_at, caci_validated_by, photo_data, status, created_at, updated_at, NULL::text AS caci_attachment_data";
const detailColumns = "id, first_name, last_name, email, phone, held_level, teaching_level, qualifications, to_char(last_caci, 'YYYY-MM-DD') AS last_caci, to_char(caci_valid_until, 'YYYY-MM-DD') AS caci_valid_until, caci_observations, caci_attachment_name, to_char(caci_validated_at, 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS caci_validated_at, caci_validated_by, photo_data, status, created_at, updated_at, caci_attachment_data";

export function postgresMemberStore(pool: Pool): MemberStore {
  return {
    async list(includeArchived, query) {
      const values: unknown[] = [];
      const conditions = includeArchived ? [] : ["status = 'active'"];
      if (query) {
        values.push(`%${query}%`);
        conditions.push(`(first_name ILIKE $${values.length} OR last_name ILIKE $${values.length} OR email ILIKE $${values.length})`);
      }
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const result = await pool.query<MemberRow>(`SELECT ${listColumns} FROM member ${where} ORDER BY last_name, first_name, id`, values);
      return result.rows.map(map);
    },
    async get(id) {
      const { rows } = await pool.query<MemberRow>(`SELECT ${detailColumns} FROM member WHERE id = $1`, [id]);
      return rows[0] ? map(rows[0]) : null;
    },
    async create(id, input, now) {
      const { rows: [row] } = await pool.query<MemberRow>(
        `INSERT INTO member (id, first_name, last_name, email, phone, held_level, teaching_level, qualifications, last_caci, caci_valid_until, caci_observations, caci_attachment_data, caci_attachment_name, photo_data, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'active', $15, $15) RETURNING ${detailColumns}`,
        [id, input.firstName, input.lastName, input.email, input.phone, input.heldLevel, input.teachingLevel, input.qualifications, input.lastCaci, input.caciValidUntil, input.caciObservations, input.caciAttachmentData, input.caciAttachmentName, input.photoData, now],
      );
      return map(row);
    },
    async update(id, input, now) {
      const { rows: [row] } = await pool.query<MemberRow>(
        `UPDATE member SET first_name = $2, last_name = $3, email = $4, phone = $5, held_level = $6, teaching_level = $7,
         qualifications = $8, last_caci = $9, caci_valid_until = $10, caci_observations = $11, caci_attachment_data = $12, caci_attachment_name = $13,
         caci_validated_at = CASE WHEN last_caci IS DISTINCT FROM $9 THEN NULL ELSE caci_validated_at END,
         caci_validated_by = CASE WHEN last_caci IS DISTINCT FROM $9 THEN NULL ELSE caci_validated_by END,
         photo_data = $14, updated_at = $15 WHERE id = $1 RETURNING ${detailColumns}`,
        [id, input.firstName, input.lastName, input.email, input.phone, input.heldLevel, input.teachingLevel, input.qualifications, input.lastCaci, input.caciValidUntil, input.caciObservations, input.caciAttachmentData, input.caciAttachmentName, input.photoData, now],
      );
      return row ? map(row) : null;
    },
    async setStatus(id, status, now) {
      const { rows: [row] } = await pool.query<MemberRow>(
        `UPDATE member SET status = $2, updated_at = $3 WHERE id = $1 RETURNING ${detailColumns}`, [id, status, now],
      );
      return row ? map(row) : null;
    },
    async validateCaci(id, now, validatedBy) {
      const { rows: [row] } = await pool.query<MemberRow>(
        `UPDATE member SET caci_validated_at = $2, caci_validated_by = $3, updated_at = $2
         WHERE id = $1 AND last_caci IS NOT NULL AND caci_valid_until IS NOT NULL
         RETURNING ${detailColumns}`, [id, now, validatedBy],
      );
      return row ? map(row) : null;
    },
  };
}
