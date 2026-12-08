import type { D1Database } from "./database.ts";
import { first, statement } from "./database.ts";

export type SessionIdentity = { id: string; name: string };

async function digest(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, "0")).join("");
}

export function d1SessionAuth(database: D1Database, now: () => Date = () => new Date(), id: () => string = () => crypto.randomUUID()) {
  const expiry = () => new Date(now().getTime() + 8 * 60 * 60 * 1000).toISOString();
  return {
    async authenticate(token: string): Promise<string | null> {
      const row = await first<{ id: string }>(database, `SELECT u.id FROM app_session s JOIN app_user u ON u.id = s.user_id
        JOIN member m ON lower(m.email) = lower(u.email) AND m.status = 'active' WHERE s.token_digest = ? AND s.expires_at > ?`, await digest(token), now().toISOString());
      return row?.id ?? null;
    },
    async identity(token: string): Promise<SessionIdentity | null> {
      return first<SessionIdentity>(database, `SELECT m.id, m.first_name || ' ' || m.last_name AS name FROM app_session s
        JOIN app_user u ON u.id = s.user_id JOIN member m ON lower(m.email) = lower(u.email) AND m.status = 'active'
        WHERE s.token_digest = ? AND s.expires_at > ? ORDER BY m.id LIMIT 1`, await digest(token), now().toISOString());
    },
    async login(email: string, token: string): Promise<boolean> {
      const normalizedEmail = email.trim();
      if (!await first(database, "SELECT 1 FROM member WHERE lower(email) = lower(?) AND status = 'active' LIMIT 1", normalizedEmail)) return false;
      const tokenDigest = await digest(token);
      await database.batch([
        statement(database, "INSERT INTO app_user (id, email) VALUES (?, ?) ON CONFLICT DO NOTHING", id(), normalizedEmail),
        statement(database, `INSERT INTO app_session (token_digest, user_id, expires_at)
          SELECT ?, id, ? FROM app_user WHERE lower(email) = lower(?) LIMIT 1`, tokenDigest, expiry(), normalizedEmail),
      ]);
      return Boolean(await first(database, "SELECT 1 FROM app_session WHERE token_digest = ?", tokenDigest));
    },
    async logout(token: string): Promise<void> {
      await statement(database, "DELETE FROM app_session WHERE token_digest = ?", await digest(token)).run();
    },
  };
}
