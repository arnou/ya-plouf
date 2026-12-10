import type { DatabaseSync } from "node:sqlite";
import type { LinkedMember, MemberAccountStore } from "../../packages/application/member-accounts.ts";

export function sqliteMemberAccountStore(database: DatabaseSync): MemberAccountStore {
  return {
    async roleForUser(userId) {
      const row = database.prepare("SELECT role FROM app_user WHERE id = ?").get(userId) as { role: string } | undefined;
      return row?.role ?? null;
    },
    async membersForUser(userId) {
      return database.prepare(`SELECT m.id, m.first_name AS firstName, m.last_name AS lastName, m.photo_data AS photoData
        FROM member_account a JOIN member m ON m.id = a.member_id
        WHERE a.user_id = ? AND m.status = 'active' ORDER BY m.last_name COLLATE NOCASE, m.first_name COLLATE NOCASE`)
        .all(userId) as LinkedMember[];
    },
    async bootstrapAdmin(input) {
      database.exec("BEGIN IMMEDIATE");
      try {
        if (database.prepare("SELECT 1 FROM app_user WHERE role = 'admin' LIMIT 1").get()) {
          database.exec("ROLLBACK");
          return null;
        }
        const member = database.prepare(`SELECT id, first_name AS firstName, last_name AS lastName
          FROM member WHERE id = ? AND status = 'active'`).get(input.memberId) as LinkedMember | undefined;
        if (!member || database.prepare("SELECT 1 FROM member_account WHERE member_id = ?").get(input.memberId)) {
          database.exec("ROLLBACK");
          return null;
        }
        const user = database.prepare("SELECT id FROM app_user WHERE id = ? AND lower(email) = lower(?) AND email_verified = 1")
          .get(input.id, input.email.trim()) as { id: string } | undefined;
        if (!user || database.prepare("SELECT 1 FROM app_user WHERE role = 'admin' AND id <> ? LIMIT 1").get(user.id)) {
          database.exec("ROLLBACK");
          return null;
        }
        database.prepare("UPDATE app_user SET role = 'admin', name = ?, updated_at = ? WHERE id = ?")
          .run(`${member.firstName} ${member.lastName}`, input.now, user.id);
        database.prepare("INSERT INTO member_account (member_id, user_id, linked_at) VALUES (?, ?, ?)")
          .run(member.id, user.id, input.now);
        database.exec("COMMIT");
        return { userId: user.id, member };
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    async createInvitation(input) {
      const result = database.prepare(`INSERT INTO member_invitation (token_digest, member_id, target_email, expires_at, created_at, created_by)
        SELECT ?, m.id, ?, ?, ?, ? FROM member m
        WHERE m.id = ? AND m.status = 'active' AND m.email IS NOT NULL AND lower(m.email) = lower(?)
        AND NOT EXISTS (SELECT 1 FROM member_account a WHERE a.member_id = m.id)
        AND NOT EXISTS (SELECT 1 FROM member_invitation i WHERE i.member_id = m.id AND i.used_at IS NULL AND i.expires_at > ?)`)
        .run(input.tokenDigest, input.email.trim(), input.expiresAt, input.createdAt, input.createdBy, input.memberId, input.email.trim(), input.createdAt);
      return result.changes === 1;
    },
    async redeemInvitation(input) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const invite = database.prepare(`SELECT i.member_id AS id, m.first_name AS firstName, m.last_name AS lastName
          FROM member_invitation i JOIN member m ON m.id = i.member_id
          WHERE i.token_digest = ? AND i.used_at IS NULL AND i.expires_at > ?
          AND lower(i.target_email) = lower(?) AND m.status = 'active'
          AND NOT EXISTS (SELECT 1 FROM member_account a WHERE a.member_id = m.id)`)
          .get(input.tokenDigest, input.now, input.email.trim()) as LinkedMember | undefined;
        if (!invite) { database.exec("ROLLBACK"); return null; }
        database.prepare(`INSERT INTO member_account (member_id, user_id, linked_at, invitation_id)
          VALUES (?, ?, ?, ?)`).run(invite.id, input.userId, input.now, input.tokenDigest);
        database.prepare("UPDATE member_invitation SET used_at = ?, used_by = ? WHERE token_digest = ? AND used_at IS NULL")
          .run(input.now, input.userId, input.tokenDigest);
        database.exec("COMMIT");
        return { ...invite };
      } catch (error) { database.exec("ROLLBACK"); throw error; }
    },
  };
}
