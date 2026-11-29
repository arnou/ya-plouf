import type { Pool } from "pg";
import type { Member, MemberInput, MemberStatus } from "../domain/member.ts";
import type { MemberStore } from "../application/members.ts";

type MemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  held_level: string | null;
  qualifications: string[];
  last_caci: string | null;
  photo_data: string | null;
  status: MemberStatus;
  created_at: string;
  updated_at: string;
};

function map(row: MemberRow): Member {
  return {
    id: row.id, firstName: row.first_name, lastName: row.last_name, email: row.email, phone: row.phone,
    heldLevel: row.held_level, qualifications: row.qualifications, lastCaci: row.last_caci, photoData: row.photo_data,
    status: row.status, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

const listColumns = "id, first_name, last_name, email, phone, held_level, qualifications, to_char(last_caci, 'YYYY-MM-DD') AS last_caci, NULL::text AS photo_data, status, created_at, updated_at";
const detailColumns = "id, first_name, last_name, email, phone, held_level, qualifications, to_char(last_caci, 'YYYY-MM-DD') AS last_caci, photo_data, status, created_at, updated_at";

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
        `INSERT INTO member (id, first_name, last_name, email, phone, held_level, qualifications, last_caci, photo_data, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', $10, $10) RETURNING ${detailColumns}`,
        [id, input.firstName, input.lastName, input.email, input.phone, input.heldLevel, input.qualifications, input.lastCaci, input.photoData, now],
      );
      return map(row);
    },
    async update(id, input, now) {
      const { rows: [row] } = await pool.query<MemberRow>(
        `UPDATE member SET first_name = $2, last_name = $3, email = $4, phone = $5, held_level = $6,
         qualifications = $7, last_caci = $8, photo_data = $9, updated_at = $10 WHERE id = $1 RETURNING ${detailColumns}`,
        [id, input.firstName, input.lastName, input.email, input.phone, input.heldLevel, input.qualifications, input.lastCaci, input.photoData, now],
      );
      return row ? map(row) : null;
    },
    async setStatus(id, status, now) {
      const { rows: [row] } = await pool.query<MemberRow>(
        `UPDATE member SET status = $2, updated_at = $3 WHERE id = $1 RETURNING ${detailColumns}`, [id, status, now],
      );
      return row ? map(row) : null;
    },
  };
}
