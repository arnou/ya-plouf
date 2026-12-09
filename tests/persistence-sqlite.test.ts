import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { members } from "../packages/application/members.ts";
import { migrateSqliteDatabase, sqliteDatabasePath } from "../packages/persistence-sqlite/database.ts";
import { sqliteMemberStore } from "../packages/persistence-sqlite/member-store.ts";
import { sqliteSessionAuth } from "../packages/persistence-sqlite/session-auth.ts";
import { sqliteMemberAccountStore } from "../packages/persistence-sqlite/member-account-store.ts";

test("SQLite accepts an in-memory path without creating a file", () => {
  assert.equal(sqliteDatabasePath(":memory:"), ":memory:");
});

test("SQLite member adapter persists and updates a member", async () => {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  try {
    await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
    const service = members(sqliteMemberStore(database), () => "2026-12-08T12:00:00.000Z", () => "member-1");
    const created = await service.create({
      firstName: "Camille", lastName: "Exemple", email: "camille@example.test", phone: null,
      heldLevel: "N2", teachingLevel: null, qualifications: ["RIFAP"], lastCaci: "2026-01-01",
      caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null,
    });
    assert.equal(created.caciValidUntil, "2026-12-31");
    assert.deepEqual(created.qualifications, ["RIFAP"]);
    assert.equal((await service.list(false, "camille")).length, 1);

    await service.update(created.id, { ...created, qualifications: ["RIFAP", "Nitrox"] });
    assert.deepEqual((await service.get(created.id)).qualifications, ["RIFAP", "Nitrox"]);
    await service.archive(created.id);
    assert.equal((await service.list(false)).length, 0);
    assert.equal((await service.list(true)).length, 1);
  } finally {
    database.close();
  }
});

test("SQLite sessions accept active member email and expire", async () => {
  const database = new DatabaseSync(":memory:");
  const clock = { value: new Date("2026-12-08T12:00:00.000Z") };
  try {
    await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
    const service = members(sqliteMemberStore(database), () => clock.value.toISOString(), () => "member-2");
    await service.create({
      firstName: "Alex", lastName: "Test", email: "alex@example.test", phone: null,
      heldLevel: "N1", teachingLevel: null, qualifications: [], lastCaci: "2026-01-01",
      caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null,
    });
    const auth = sqliteSessionAuth(database, () => clock.value, () => "user-2");
    assert.equal(await auth.login("ALEX@example.test", "opaque-token"), true);
    assert.equal(await auth.authenticate("opaque-token"), "user-2");
    assert.deepEqual(await auth.identity("opaque-token"), { id: "member-2", name: "Alex Test" });
    clock.value = new Date("2026-12-08T21:00:00.000Z");
    assert.equal(await auth.authenticate("opaque-token"), null);
    await auth.logout("opaque-token");
  } finally {
    database.close();
  }
});

test("les invitations relient explicitement une fiche et sont à usage unique", async () => {
  const database = new DatabaseSync(":memory:");
  try {
    await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
    let nextMemberId = 0;
    const service = members(sqliteMemberStore(database), () => "2026-12-08T12:00:00.000Z", () => `member-invite-${++nextMemberId}`);
    const member = await service.create({
      firstName: "Camille", lastName: "Famille", email: "famille@example.test", phone: null,
      heldLevel: "N1", teachingLevel: null, qualifications: [], lastCaci: "2026-01-01",
      caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null,
    });
    const familyMember = await service.create({
      firstName: "Alex", lastName: "Famille", email: "famille@example.test", phone: null,
      heldLevel: "N1", teachingLevel: null, qualifications: [], lastCaci: "2026-01-01",
      caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null,
    });
    database.prepare(`INSERT INTO app_user (id, email, name, email_verified, created_at, updated_at, role)
      VALUES ('admin-1', 'admin@example.test', 'Admin', 1, '2026-01-01', '2026-01-01', 'admin')`).run();
    database.prepare(`INSERT INTO app_user (id, email, name, email_verified, created_at, updated_at, role)
      VALUES ('user-1', 'famille@example.test', 'Compte famille', 1, '2026-01-01', '2026-01-01', 'member')`).run();
    const store = sqliteMemberAccountStore(database);
    assert.equal(await store.createInvitation({
      tokenDigest: "digest-1", memberId: member.id, email: member.email!, expiresAt: "2026-12-09T12:00:00.000Z",
      createdAt: "2026-12-08T12:00:00.000Z", createdBy: "admin-1",
    }), true);
    assert.equal(await store.createInvitation({
      tokenDigest: "digest-2", memberId: familyMember.id, email: familyMember.email!, expiresAt: "2026-12-09T12:00:00.000Z",
      createdAt: "2026-12-08T12:00:00.000Z", createdBy: "admin-1",
    }), true);
    assert.equal(await store.createInvitation({
      tokenDigest: "duplicate-invite", memberId: member.id, email: member.email!, expiresAt: "2026-12-09T12:00:00.000Z",
      createdAt: "2026-12-08T12:00:00.000Z", createdBy: "admin-1",
    }), false);
    assert.equal(await store.redeemInvitation({ tokenDigest: "digest-1", userId: "user-1", email: member.email!, now: "2026-12-10T13:00:00.000Z" }), null);
    assert.equal(await store.redeemInvitation({ tokenDigest: "digest-1", userId: "user-1", email: "wrong@example.test", now: "2026-12-08T13:00:00.000Z" }), null);
    assert.deepEqual(await store.redeemInvitation({ tokenDigest: "digest-1", userId: "user-1", email: "FAMILLE@example.test", now: "2026-12-08T13:00:00.000Z" }), {
      id: member.id, firstName: "Camille", lastName: "Famille",
    });
    assert.equal(await store.redeemInvitation({ tokenDigest: "digest-1", userId: "user-1", email: member.email!, now: "2026-12-08T13:00:00.000Z" }), null);
    assert.deepEqual(await store.redeemInvitation({ tokenDigest: "digest-2", userId: "user-1", email: member.email!, now: "2026-12-08T13:00:00.000Z" }), {
      id: familyMember.id, firstName: "Alex", lastName: "Famille",
    });
    assert.equal((await store.membersForUser("user-1")).length, 2);
  } finally { database.close(); }
});
