import type { Pool } from "pg";
import type { Commission, CommissionDetail, CommissionInput, CommissionMember } from "../domain/commission.ts";
import type { CommissionStore } from "../application/commissions.ts";

type CommissionRow = { id: string; name: string; description: string; member_count: number; created_at: string; updated_at: string };
type CommissionMemberRow = { member_id: string; first_name: string; last_name: string; role: string; joined_at: string };

function map(row: CommissionRow): Commission {
  return { id: row.id, name: row.name, description: row.description, memberCount: Number(row.member_count), createdAt: row.created_at, updatedAt: row.updated_at };
}

function mapMember(row: CommissionMemberRow): CommissionMember {
  return { memberId: row.member_id, firstName: row.first_name, lastName: row.last_name, role: row.role, joinedAt: row.joined_at };
}

const commissionColumns = "c.id, c.name, c.description, count(cm.member_id)::int AS member_count, c.created_at, c.updated_at";

export function postgresCommissionStore(pool: Pool): CommissionStore {
  return {
    async list() {
      const { rows } = await pool.query<CommissionRow>(`SELECT ${commissionColumns} FROM commission c LEFT JOIN commission_member cm ON cm.commission_id = c.id GROUP BY c.id ORDER BY c.name, c.id`);
      return rows.map(map);
    },
    async get(id) {
      const { rows } = await pool.query<CommissionRow>(`SELECT ${commissionColumns} FROM commission c LEFT JOIN commission_member cm ON cm.commission_id = c.id WHERE c.id = $1 GROUP BY c.id`, [id]);
      if (!rows[0]) return null;
      const { rows: memberRows } = await pool.query<CommissionMemberRow>(
        `SELECT cm.member_id, m.first_name, m.last_name, cm.role, cm.joined_at FROM commission_member cm JOIN member m ON m.id = cm.member_id WHERE cm.commission_id = $1 ORDER BY m.last_name, m.first_name, cm.member_id`, [id],
      );
      return { ...map(rows[0]), members: memberRows.map(mapMember) };
    },
    async create(id, input, now) {
      const { rows: [row] } = await pool.query<CommissionRow>(
        `INSERT INTO commission (id, name, description, created_at, updated_at) VALUES ($1, $2, $3, $4, $4) RETURNING id, name, description, 0::int AS member_count, created_at, updated_at`, [id, input.name, input.description ?? "", now],
      );
      return map(row);
    },
    async update(id, input, now) {
      const { rows: [row] } = await pool.query<CommissionRow>(
        `UPDATE commission SET name = $2, description = $3, updated_at = $4 WHERE id = $1 RETURNING id, name, description, (SELECT count(*)::int FROM commission_member WHERE commission_id = commission.id) AS member_count, created_at, updated_at`, [id, input.name, input.description ?? "", now],
      );
      return row ? map(row) : null;
    },
    async addMember(commissionId, membershipId, memberId, role, now) {
      const { rows } = await pool.query<CommissionMemberRow>(
        `INSERT INTO commission_member (id, commission_id, member_id, role, joined_at)
         SELECT $1, $2, $3, $4, $5 WHERE EXISTS (SELECT 1 FROM commission WHERE id = $2) AND EXISTS (SELECT 1 FROM member WHERE id = $3)
         ON CONFLICT (commission_id, member_id) DO NOTHING
         RETURNING member_id, (SELECT m.first_name FROM member AS m WHERE m.id = commission_member.member_id) AS first_name, (SELECT m.last_name FROM member AS m WHERE m.id = commission_member.member_id) AS last_name, role, joined_at`, [membershipId, commissionId, memberId, role, now],
      );
      if (rows[0]) return mapMember(rows[0]);
      const commission = await pool.query("SELECT 1 FROM commission WHERE id = $1", [commissionId]);
      if (!commission.rowCount) return null;
      const member = await pool.query("SELECT 1 FROM member WHERE id = $1", [memberId]);
      if (!member.rowCount) return "member_not_found";
      return "duplicate";
    },
    async removeMember(commissionId, memberId) {
      const result = await pool.query("DELETE FROM commission_member WHERE commission_id = $1 AND member_id = $2", [commissionId, memberId]);
      return result.rowCount === 1;
    },
  };
}
