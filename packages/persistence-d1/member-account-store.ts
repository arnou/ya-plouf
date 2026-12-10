import type { MemberAccountStore } from "../../packages/application/member-accounts.ts";
import type { D1Database } from "./database.ts";
import { all, first, statement } from "./database.ts";

export function d1MemberAccountStore(database: D1Database): MemberAccountStore {
  return {
    async roleForUser(userId) {
      const row = await first<{ role: string }>(database, "SELECT role FROM app_user WHERE id = ?", userId);
      return row?.role ?? null;
    },
    async membersForUser(userId) {
      return all(database, `SELECT m.id, m.first_name AS firstName, m.last_name AS lastName, m.photo_data AS photoData
        FROM member_account a JOIN member m ON m.id = a.member_id
        WHERE a.user_id = ? AND m.status = 'active' ORDER BY m.last_name COLLATE NOCASE, m.first_name COLLATE NOCASE`, userId);
    },
    async bootstrapAdmin(input) {
      const member = await first<{ id: string; firstName: string; lastName: string }>(database, `SELECT id, first_name AS firstName, last_name AS lastName
        FROM member WHERE id = ? AND status = 'active'`, input.memberId);
      if (!member || await first(database, "SELECT 1 FROM app_user WHERE role = 'admin' LIMIT 1") ||
        await first(database, "SELECT 1 FROM member_account WHERE member_id = ?", member.id)) return null;

      await database.batch([
        statement(database, `UPDATE app_user SET role = 'admin', name = ?, updated_at = ?
          WHERE id = ? AND lower(email) = lower(?) AND email_verified = 1
          AND NOT EXISTS (SELECT 1 FROM app_user WHERE role = 'admin' AND id <> ?)`, `${member.firstName} ${member.lastName}`, input.now, input.id, input.email.trim(), input.id),
        statement(database, `INSERT INTO member_account (member_id, user_id, linked_at)
          SELECT ?, id, ? FROM app_user WHERE id = ? AND lower(email) = lower(?) AND role = 'admin'
          AND NOT EXISTS (SELECT 1 FROM member_account WHERE member_id = ?)`, member.id, input.now, input.id, input.email.trim(), member.id),
      ]);
      const user = await first<{ id: string }>(database, `SELECT u.id FROM app_user u JOIN member_account a ON a.user_id = u.id
        WHERE a.member_id = ? AND u.role = 'admin' AND u.id = ?`, member.id, input.id);
      return user ? { userId: user.id, member: { ...member } } : null;
    },
    async createInvitation(input) {
      const result = await statement(database, `INSERT INTO member_invitation (token_digest, member_id, target_email, expires_at, created_at, created_by)
        SELECT ?, m.id, ?, ?, ?, ? FROM member m
        WHERE m.id = ? AND m.status = 'active' AND m.email IS NOT NULL AND lower(m.email) = lower(?)
        AND NOT EXISTS (SELECT 1 FROM member_account a WHERE a.member_id = m.id)
        AND NOT EXISTS (SELECT 1 FROM member_invitation i WHERE i.member_id = m.id AND i.used_at IS NULL AND i.expires_at > ?)`,
      input.tokenDigest, input.email.trim(), input.expiresAt, input.createdAt, input.createdBy, input.memberId, input.email.trim(), input.createdAt).run();
      return result.meta.changes === 1;
    },
    async redeemInvitation(input) {
      await database.batch([
        statement(database, `INSERT INTO member_account (member_id, user_id, linked_at, invitation_id)
          SELECT i.member_id, ?, ?, i.token_digest FROM member_invitation i JOIN member m ON m.id = i.member_id
          WHERE i.token_digest = ? AND i.used_at IS NULL AND i.expires_at > ? AND lower(i.target_email) = lower(?)
          AND m.status = 'active' AND NOT EXISTS (SELECT 1 FROM member_account a WHERE a.member_id = m.id)`,
        input.userId, input.now, input.tokenDigest, input.now, input.email.trim()),
        statement(database, `UPDATE member_invitation SET used_at = ?, used_by = ? WHERE token_digest = ? AND used_at IS NULL
          AND EXISTS (SELECT 1 FROM member_account a WHERE a.invitation_id = member_invitation.token_digest AND a.user_id = ?)`,
        input.now, input.userId, input.tokenDigest, input.userId),
      ]);
      const linked = await first<{ id: string; firstName: string; lastName: string }>(database, `SELECT m.id, m.first_name AS firstName, m.last_name AS lastName
        FROM member_account a JOIN member m ON m.id = a.member_id
        WHERE a.invitation_id = ? AND a.user_id = ?`, input.tokenDigest, input.userId);
      return linked ? { ...linked } : null;
    },
  };
}
