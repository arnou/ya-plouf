import { createHash, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type SessionIdentity = { id: string; name: string };

export function sqliteSessionAuth(
  database: DatabaseSync,
  now: () => Date = () => new Date(),
  id: () => string = randomUUID,
) {
  const digest = (token: string) => createHash("sha256").update(token).digest("hex");
  const expiry = () => new Date(now().getTime() + 8 * 60 * 60 * 1000).toISOString();

  return {
    async authenticate(token: string): Promise<string | null> {
      const row = database.prepare(`SELECT u.id FROM app_session s
        JOIN app_user u ON u.id = s.user_id
        JOIN member m ON lower(m.email) = lower(u.email) AND m.status = 'active'
        WHERE s.token_digest = ? AND s.expires_at > ?`)
        .get(digest(token), now().toISOString()) as { id: string } | undefined;
      return row?.id ?? null;
    },
    async identity(token: string): Promise<SessionIdentity | null> {
      const row = database.prepare(`SELECT m.id, m.first_name || ' ' || m.last_name AS name
        FROM app_session s
        JOIN app_user u ON u.id = s.user_id
        JOIN member m ON lower(m.email) = lower(u.email) AND m.status = 'active'
        WHERE s.token_digest = ? AND s.expires_at > ?
        ORDER BY m.id LIMIT 1`)
        .get(digest(token), now().toISOString()) as SessionIdentity | undefined;
      return row ? { ...row } : null;
    },
    async login(email: string, token: string): Promise<boolean> {
      const normalizedEmail = email.trim();
      const member = database.prepare("SELECT 1 FROM member WHERE lower(email) = lower(?) AND status = 'active' LIMIT 1")
        .get(normalizedEmail);
      if (!member) return false;

      database.exec("BEGIN IMMEDIATE");
      try {
        database.prepare("INSERT INTO app_user (id, email) VALUES (?, ?) ON CONFLICT DO NOTHING")
          .run(id(), normalizedEmail);
        const user = database.prepare("SELECT id FROM app_user WHERE lower(email) = lower(?) LIMIT 1")
          .get(normalizedEmail) as { id: string } | undefined;
        if (!user) throw new Error("Échec de création de la session.");
        database.prepare("INSERT INTO app_session (token_digest, user_id, expires_at) VALUES (?, ?, ?)")
          .run(digest(token), user.id, expiry());
        database.exec("COMMIT");
        return true;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    async logout(token: string): Promise<void> {
      database.prepare("DELETE FROM app_session WHERE token_digest = ?").run(digest(token));
    },
  };
}
