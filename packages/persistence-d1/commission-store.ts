import type { Commission, CommissionMember } from "../domain/commission.ts";
import type { CommissionStore } from "../application/commissions.ts";
import { all, first, statement, type D1Database } from "./database.ts";

type Row = { id: string; name: string; description: string; memberCount: number; createdAt: string; updatedAt: string };
const columns = "c.id, c.name, c.description, count(cm.member_id) AS memberCount, c.created_at AS createdAt, c.updated_at AS updatedAt";

export function d1CommissionStore(database: D1Database): CommissionStore {
  return {
    async list() { return all<Commission>(database, `SELECT ${columns} FROM commission c LEFT JOIN commission_member cm ON cm.commission_id = c.id GROUP BY c.id ORDER BY c.name, c.id`); },
    async get(id) {
      const commission = await first<Row>(database, `SELECT ${columns} FROM commission c LEFT JOIN commission_member cm ON cm.commission_id = c.id WHERE c.id = ? GROUP BY c.id`, id);
      if (!commission) return null;
      const members = await all<CommissionMember>(database, `SELECT cm.member_id AS memberId, m.first_name AS firstName, m.last_name AS lastName, cm.role, cm.joined_at AS joinedAt FROM commission_member cm JOIN member m ON m.id = cm.member_id WHERE cm.commission_id = ? ORDER BY m.last_name, m.first_name, cm.member_id`, id);
      return { ...commission, members };
    },
    async create(id, input, now) {
      await statement(database, "INSERT INTO commission (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", id, input.name, input.description ?? "", now, now).run();
      return (await this.get(id))!;
    },
    async update(id, input, now) {
      const result = await statement(database, "UPDATE commission SET name = ?, description = ?, updated_at = ? WHERE id = ?", input.name, input.description ?? "", now, id).run();
      return result.meta.changes ? this.get(id) : null;
    },
    async addMember(commissionId, membershipId, memberId, role, now) {
      if (!await first(database, "SELECT 1 FROM commission WHERE id = ?", commissionId)) return null;
      if (!await first(database, "SELECT 1 FROM member WHERE id = ?", memberId)) return "member_not_found";
      try {
        await statement(database, "INSERT INTO commission_member (id, commission_id, member_id, role, joined_at) VALUES (?, ?, ?, ?, ?)", membershipId, commissionId, memberId, role, now).run();
      } catch (error) {
        if (error instanceof Error && /UNIQUE|constraint/i.test(error.message)) return "duplicate";
        throw error;
      }
      return first<CommissionMember>(database, "SELECT cm.member_id AS memberId, m.first_name AS firstName, m.last_name AS lastName, cm.role, cm.joined_at AS joinedAt FROM commission_member cm JOIN member m ON m.id = cm.member_id WHERE cm.id = ?", membershipId);
    },
    async removeMember(commissionId, memberId) {
      return (await statement(database, "DELETE FROM commission_member WHERE commission_id = ? AND member_id = ?", commissionId, memberId).run()).meta.changes === 1;
    },
  };
}
