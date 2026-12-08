import type { DatabaseSync } from "node:sqlite";
import type { Commission, CommissionMember } from "../domain/commission.ts";
import type { CommissionStore } from "../application/commissions.ts";

type Row = { id: string; name: string; description: string; memberCount: number; createdAt: string; updatedAt: string };
const columns = "c.id, c.name, c.description, count(cm.member_id) AS memberCount, c.created_at AS createdAt, c.updated_at AS updatedAt";

export function sqliteCommissionStore(database: DatabaseSync): CommissionStore {
  return {
    async list() {
      return database.prepare(`SELECT ${columns} FROM commission c LEFT JOIN commission_member cm ON cm.commission_id = c.id GROUP BY c.id ORDER BY c.name, c.id`).all() as unknown as Commission[];
    },
    async get(id) {
      const commission = database.prepare(`SELECT ${columns} FROM commission c LEFT JOIN commission_member cm ON cm.commission_id = c.id WHERE c.id = ? GROUP BY c.id`).get(id) as unknown as Row | undefined;
      if (!commission) return null;
      const members = database.prepare(`SELECT cm.member_id AS memberId, m.first_name AS firstName, m.last_name AS lastName, cm.role, cm.joined_at AS joinedAt FROM commission_member cm JOIN member m ON m.id = cm.member_id WHERE cm.commission_id = ? ORDER BY m.last_name, m.first_name, cm.member_id`).all(id) as unknown as CommissionMember[];
      return { ...commission, members };
    },
    async create(id, input, now) {
      database.prepare("INSERT INTO commission (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(id, input.name, input.description ?? "", now, now);
      return (await this.get(id))!;
    },
    async update(id, input, now) {
      const result = database.prepare("UPDATE commission SET name = ?, description = ?, updated_at = ? WHERE id = ?").run(input.name, input.description ?? "", now, id);
      return result.changes ? this.get(id) : null;
    },
    async addMember(commissionId, membershipId, memberId, role, now) {
      if (!database.prepare("SELECT 1 FROM commission WHERE id = ?").get(commissionId)) return null;
      if (!database.prepare("SELECT 1 FROM member WHERE id = ?").get(memberId)) return "member_not_found";
      try {
        database.prepare("INSERT INTO commission_member (id, commission_id, member_id, role, joined_at) VALUES (?, ?, ?, ?, ?)").run(membershipId, commissionId, memberId, role, now);
      } catch (error) {
        if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) return "duplicate";
        throw error;
      }
      return database.prepare("SELECT cm.member_id AS memberId, m.first_name AS firstName, m.last_name AS lastName, cm.role, cm.joined_at AS joinedAt FROM commission_member cm JOIN member m ON m.id = cm.member_id WHERE cm.id = ?").get(membershipId) as unknown as CommissionMember;
    },
    async removeMember(commissionId, memberId) {
      return database.prepare("DELETE FROM commission_member WHERE commission_id = ? AND member_id = ?").run(commissionId, memberId).changes === 1;
    },
  };
}
