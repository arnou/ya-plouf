import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { safetySheets } from "../packages/application/safety-sheets.ts";
import type { D1Database, D1PreparedStatement, D1Result } from "../packages/persistence-d1/database.ts";
import { d1MemberStore } from "../packages/persistence-d1/member-store.ts";
import { d1MemberAccountStore } from "../packages/persistence-d1/member-account-store.ts";
import { d1OutingStore } from "../packages/persistence-d1/outing-store.ts";
import { d1RegistrationStore } from "../packages/persistence-d1/registration-store.ts";
import { d1SafetyStore } from "../packages/persistence-d1/safety-store.ts";
import { d1SessionAuth } from "../packages/persistence-d1/session-auth.ts";
import { d1SettingsStore } from "../packages/persistence-d1/settings-store.ts";
import { migrateSqliteDatabase } from "../packages/persistence-sqlite/database.ts";

class LocalStatement implements D1PreparedStatement {
  private values: unknown[] = [];
  private readonly database: DatabaseSync;
  private readonly sql: string;
  constructor(database: DatabaseSync, sql: string) { this.database = database; this.sql = sql; }
  bind(...values: unknown[]): D1PreparedStatement { this.values = values; return this; }
  async first<T>(): Promise<T | null> {
    return (this.database.prepare(this.sql).get(...this.values as never[]) as T | undefined) ?? null;
  }
  async all<T>(): Promise<D1Result<T>> {
    const results = this.database.prepare(this.sql).all(...this.values as never[]) as T[];
    return { results, success: true, meta: { changes: 0 } };
  }
  async run<T>(): Promise<D1Result<T>> {
    const result = this.database.prepare(this.sql).run(...this.values as never[]);
    return { results: [], success: true, meta: { changes: Number(result.changes) } };
  }
}

class LocalD1 implements D1Database {
  private readonly database: DatabaseSync;
  constructor(database: DatabaseSync) { this.database = database; }
  prepare(query: string): D1PreparedStatement { return new LocalStatement(this.database, query); }
  async batch<T>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      const results: D1Result<T>[] = [];
      for (const statement of statements) results.push(await statement.run<T>());
      this.database.exec("COMMIT");
      return results;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }
}

test("les adaptateurs D1 partagent le schéma SQLite et gardent les inscriptions et mutations atomiques", async t => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  t.after(() => sqlite.close());
  await migrateSqliteDatabase(sqlite, new URL("../migrations/sqlite/", import.meta.url));
  const db = new LocalD1(sqlite);
  const directorId = "00000000-0000-0000-0000-000000000001";
  const memberId = randomUUID();
  const member = await d1MemberStore(db).create(memberId, {
    firstName: "Camille", lastName: "Exemple", email: "camille@example.test", phone: null,
    heldLevel: "N2", teachingLevel: null, qualifications: [], lastCaci: "2030-01-01",
    caciValidUntil: "2030-12-31", caciObservations: null, caciAttachmentData: null,
    caciAttachmentName: null, photoData: null,
  }, "2030-01-01T00:00:00.000Z");
  assert.equal(member.heldLevel, "N2");

  const auth = d1SessionAuth(db, () => new Date("2030-01-01T00:00:00.000Z"), randomUUID);
  assert.equal(await auth.login(member.email!, "session-token"), true);
  assert.equal((await auth.identity("session-token"))?.id, memberId);
  await auth.logout("session-token");
  assert.equal(await auth.authenticate("session-token"), null);

  const outingId = randomUUID();
  const outing = await d1OutingStore(db).create(outingId, {
    location: "Houat", startsOn: "2030-06-01", meetingTime: null, diveTime: null,
    capacity: 1, registrationDeadline: null, status: "published",
  }, directorId);
  const registrations = d1RegistrationStore(db);
  const registration = await registrations.register(randomUUID(), outingId, memberId, { blocks: "12 litres", comment: "À bientôt" });
  assert.equal(registration.status, "confirmed");
  assert.equal((await registrations.list(outingId))[0]?.answers.comment, "À bientôt");

  const secondId = randomUUID();
  await d1MemberStore(db).create(secondId, {
    firstName: "Alex", lastName: "Exemple", email: "alex@example.test", phone: null,
    heldLevel: "N1", teachingLevel: null, qualifications: [], lastCaci: null,
    caciValidUntil: null, caciObservations: null, photoData: null,
  }, "2030-01-01T00:00:00.000Z");
  assert.equal((await registrations.register(randomUUID(), outingId, secondId, {})).status, "waitlisted");
  await d1OutingStore(db).update(outingId, { ...outing, capacity: 2 });
  assert.equal((await registrations.list(outingId)).find(value => value.memberId === secondId)?.status, "confirmed");

  const settings = d1SettingsStore(db);
  assert.equal((await settings.get()).emailFrom, null);
  await settings.save({
    appIconData: null,
    emailFrom: "club@example.test",
    outingsEmail: "sorties@example.test",
    wetsuitSizes: ["Homme M"],
    blockOptions: ["12 litres"],
    stabOptions: ["M"],
    travelOptions: ["Camion du club"],
  });
  assert.equal((await settings.get()).emailFrom, "club@example.test");
  assert.deepEqual((await settings.get()).wetsuitSizes, ["Homme M"]);

  const safety = safetySheets({ store: d1SafetyStore(db), now: () => "2030-01-01T12:00:00.000Z", id: randomUUID, digest: async value => JSON.stringify(value) });
  const preview = await safety.view(outingId, directorId);
  const initialized = await safety.mutate(outingId, directorId, randomUUID(), preview.token, { kind: "initialize" });
  assert.equal(initialized.revision, 1);
  assert.equal((await safety.view(outingId, directorId)).participants.length, 2);
});

test("l'adaptateur D1 lie une fiche explicite au compte vérifié et permet les comptes famille", async t => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  t.after(() => sqlite.close());
  await migrateSqliteDatabase(sqlite, new URL("../migrations/sqlite/", import.meta.url));
  const db = new LocalD1(sqlite);
  const store = d1MemberAccountStore(db);
  const now = "2030-01-01T00:00:00.000Z";
  const firstId = randomUUID();
  const secondId = randomUUID();
  const memberStore = d1MemberStore(db);
  const profile = { email: "famille@example.test", phone: null, heldLevel: "N1", teachingLevel: null, qualifications: [], lastCaci: null, caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null };
  await memberStore.create(firstId, { ...profile, firstName: "Camille", lastName: "Famille" }, now);
  await memberStore.create(secondId, { ...profile, firstName: "Alex", lastName: "Famille" }, now);
  const userId = randomUUID();
  sqlite.prepare(`INSERT INTO app_user (id, email, name, email_verified, created_at, updated_at, role)
    VALUES (?, ?, ?, 1, ?, ?, 'member')`).run(userId, profile.email, "Famille", now, now);
  assert.deepEqual(await store.bootstrapAdmin({ memberId: firstId, email: profile.email, id: userId, now }), {
    userId, member: { id: firstId, firstName: "Camille", lastName: "Famille" },
  });
  assert.equal(await store.createInvitation({ tokenDigest: "family-invite-digest", memberId: secondId, email: profile.email, expiresAt: "2030-01-02T00:00:00.000Z", createdAt: now, createdBy: userId }), true);
  assert.deepEqual(await store.redeemInvitation({ tokenDigest: "family-invite-digest", userId, email: profile.email, now }), {
    id: secondId, firstName: "Alex", lastName: "Famille",
  });
  assert.equal((await store.membersForUser(userId)).length, 2);
});
