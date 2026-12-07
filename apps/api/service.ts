import { createHash, createHmac } from "node:crypto";
import type { Pool } from "pg";
import { safetySheets } from "../../packages/application/safety-sheets.ts";
import { postgresSafetyStore } from "../../packages/persistence-postgres/safety-store.ts";
import { registrations } from "../../packages/application/registrations.ts";
import { postgresRegistrationStore } from "../../packages/persistence-postgres/registration-store.ts";
import { settings } from "../../packages/application/settings.ts";
import { postgresSettingsStore } from "../../packages/persistence-postgres/settings-store.ts";

export type Digest = (data: unknown) => Promise<string>;

export function createRegistrationService(pool: Pool) {
  return registrations(postgresRegistrationStore(pool), () => crypto.randomUUID());
}

export function createSettingsService(pool: Pool) {
  return settings(postgresSettingsStore(pool));
}

export function nodeDigest(signingKey: string): Digest {
  return async data => createHmac("sha256", signingKey).update(JSON.stringify(data)).digest("hex");
}

export function createSafetyService(pool: Pool, digest: Digest) {
  return safetySheets({
    store: postgresSafetyStore(pool),
    now: () => new Date().toISOString(),
    id: () => crypto.randomUUID(),
    digest,
  });
}

export function authenticateWith(pool: Pool) {
  return async (token: string) => {
    const digest = createHash("sha256").update(token).digest("hex");
    const { rows: [session] } = await pool.query<{ user_id: string }>(
      "SELECT user_id FROM app_session WHERE token_digest = $1 AND expires_at > now()", [digest],
    );
    return session?.user_id ?? null;
  };
}

export function authenticateSession(pool: Pool) {
  return async (token: string) => {
    const digest = createHash("sha256").update(token).digest("hex");
    const { rows: [session] } = await pool.query<{ user_id: string }>(
      `SELECT s.user_id
       FROM app_session s
       JOIN app_user u ON u.id = s.user_id
       JOIN member m ON lower(m.email) = lower(u.email) AND m.status = 'active'
       WHERE s.token_digest = $1 AND s.expires_at > now()`, [digest],
    );
    return session?.user_id ?? null;
  };
}

export function sessionMemberIdentity(pool: Pool) {
  return async (token: string) => {
    const digest = createHash("sha256").update(token).digest("hex");
    const { rows: [member] } = await pool.query<{ id: string; name: string }>(
      `SELECT m.id, m.first_name || ' ' || m.last_name AS name
       FROM app_session s
       JOIN app_user u ON u.id = s.user_id
       JOIN member m ON lower(m.email) = lower(u.email) AND m.status = 'active'
       WHERE s.token_digest = $1 AND s.expires_at > now()
       ORDER BY m.id
       LIMIT 1`, [digest],
    );
    return member ?? null;
  };
}

export async function createEmailSession(pool: Pool, email: string, token: string, userId: string) {
  const { rows: [member] } = await pool.query<{ id: string }>(
    "SELECT id FROM member WHERE lower(email) = lower($1) AND status = 'active' LIMIT 1", [email.trim()],
  );
  if (!member) return false;
  await pool.query(
    "INSERT INTO app_user (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [userId, email.trim()],
  );
  const { rows: [user] } = await pool.query<{ id: string }>("SELECT id FROM app_user WHERE lower(email) = lower($1)", [email.trim()]);
  const digest = createHash("sha256").update(token).digest("hex");
  await pool.query("INSERT INTO app_session (token_digest, user_id, expires_at) VALUES ($1, $2, now() + interval '8 hours')", [digest, user.id]);
  return true;
}

export async function revokeSession(pool: Pool, token: string) {
  await pool.query("DELETE FROM app_session WHERE token_digest = $1", [createHash("sha256").update(token).digest("hex")]);
}
