import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import test from "node:test";
import { createApi } from "../apps/api/http.ts";
import { safetySheets } from "../packages/application/safety-sheets.ts";
import type { Action, SafetyView } from "../packages/application/safety-sheets.ts";
import { sqliteSafetyStore } from "../packages/persistence-sqlite/safety-store.ts";
import { migrateSqliteDatabase, openSqliteDatabase } from "../packages/persistence-sqlite/database.ts";

test("parcours #13 via HTTP et SQLite", async t => {
  const database = openSqliteDatabase(":memory:");
  t.after(() => database.close());
  await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));

  const [director, other, outing, emptyOuting, draftOuting, member, waitlisted, cancelled, late, manual, registration, lateRegistration]
    = Array.from({ length: 12 }, randomUUID);
  const directorToken = "d".repeat(43);
  const otherToken = "o".repeat(43);
  database.prepare("INSERT INTO app_user (id) VALUES (?), (?)").run(director, other);
  const addOuting = database.prepare(`INSERT INTO outing
    (id, director_id, status, starts_on, registration_token) VALUES (?, ?, ?, '2030-06-01', ?)`);
  addOuting.run(outing, director, "published", randomUUID());
  addOuting.run(emptyOuting, director, "published", randomUUID());
  addOuting.run(draftOuting, director, "draft", randomUUID());
  const addMember = database.prepare("INSERT INTO member (id, first_name, last_name, held_level) VALUES (?, ?, 'Exemple', ?)");
  for (const [id, firstName, level] of [[member, "Camille", "N2"], [waitlisted, "Attente", "N1"],
    [cancelled, "Annulé", "N3"], [late, "Tardif", "N2"], [manual, "Manuel", "N1"]]) {
    addMember.run(id, firstName, level);
  }
  const addRegistration = database.prepare("INSERT INTO outing_registration (id, outing_id, member_id, status) VALUES (?, ?, ?, ?)");
  addRegistration.run(registration, outing, member, "confirmed");
  addRegistration.run(randomUUID(), outing, waitlisted, "waitlisted");
  addRegistration.run(randomUUID(), outing, cancelled, "cancelled");
  addRegistration.run(randomUUID(), draftOuting, member, "confirmed");

  const service = safetySheets({
    store: sqliteSafetyStore(database),
    now: () => "2030-05-01T10:30:10.000Z",
    id: randomUUID,
    digest: async data => createHash("sha256").update(JSON.stringify(data)).digest("hex"),
  });
  const actor = (token: string) => token === directorToken ? director : token === otherToken ? other : null;
  const requestActor = (request: Request) => actor(request.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "");
  const api = createApi(service, async token => actor(token), undefined, undefined, undefined, undefined, undefined, {
    async authenticate(request) { return requestActor(request); },
    async session(request) {
      const userId = requestActor(request);
      return userId ? { authenticated: true as const, authorized: true, userId, name: "Compte de test",
        email: "test@example.test", emailVerified: true, role: "admin", members: [] } : null;
    },
    async identity() { return null; },
  });
  const path = (id: string) => `/api/sorties/${id}/feuille-securite`;
  const get = (id = outing, token = directorToken) => api.request(path(id), { headers: { Authorization: `Bearer ${token}` } });
  async function view(id = outing) {
    const response = await get(id);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    return response.json() as Promise<SafetyView>;
  }
  function send(token: string, action: Action, key = randomUUID(), id = outing, auth = directorToken) {
    return api.request(path(id), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key, Authorization: `Bearer ${auth}` },
      body: JSON.stringify({ token, action }),
    });
  }
  async function apply(action: Action) {
    return send((await view()).token, action);
  }

  assert.equal((await get(outing, otherToken)).status, 403);
  assert.equal((await api.request(path(outing))).status, 401);
  const empty = await view(emptyOuting);
  assert.equal(empty.confirmed.length, 0);
  assert.equal((await send(empty.token, { kind: "initialize" }, randomUUID(), emptyOuting)).status, 409);
  const draft = await view(draftOuting);
  assert.equal(draft.canWrite, false);
  assert.equal((await send(draft.token, { kind: "initialize" }, randomUUID(), draftOuting)).status, 409);
  const preview = await view();
  assert.deepEqual(preview.confirmed.map(candidate => candidate.id), [registration]);
  assert.equal((await send(preview.token, { kind: "initialize" }, randomUUID(), outing, otherToken)).status, 403);

  const key = randomUUID();
  const init: Action = { kind: "initialize" };
  const attempts = await Promise.all([
    send(preview.token, init, key),
    send(preview.token, init, key),
  ]);
  assert.deepEqual(attempts.map(response => response.status), [201, 201]);
  assert.deepEqual(await attempts[0].json(), await attempts[1].json());
  assert.equal((await send(preview.token, init)).status, 409);
  const initialized = await view();
  const participant = initialized.participants[0];
  assert.equal(initialized.revision, 1);
  assert.equal(initialized.participants.length, 1);
  assert.equal(participant.present, null);
  assert.equal(participant.snapshot.profile.heldLevel, "N2");
  assert.equal(participant.snapshot.recordedBy, director);
  assert.equal(participant.snapshot.registrationId, registration);
  assert.deepEqual(participant.warnings, ["caci_missing"]);

  const guest: Action = {
    kind: "add_guest", verified: true,
    profile: { firstName: "Prénom", lastName: "Invité", heldLevel: null, qualifications: [], lastCaci: null, caciValidUntil: null, caciValidatedAt: null },
  };
  assert.equal((await send(initialized.token, guest, key)).status, 409);
  assert.equal((await apply(guest)).status, 200);
  const search = await api.request(`${path(outing)}/adherents?nom=Manuel`, { headers: { Authorization: `Bearer ${directorToken}` } });
  assert.deepEqual(await search.json(), [{ id: manual, firstName: "Manuel", lastName: "Exemple" }]);
  assert.equal((await apply({ kind: "add_member", memberId: manual })).status, 200);

  database.prepare("UPDATE safety_participant SET present = 1 WHERE id = ?").run(participant.id);
  database.prepare("UPDATE member SET held_level = 'N3', last_caci = '2030-04-01' WHERE id = ?").run(member);
  addRegistration.run(lateRegistration, outing, late, "confirmed");
  addRegistration.run(randomUUID(), outing, manual, "confirmed");
  const changed = await view();
  assert.deepEqual(changed.changes.map(change => change.kind).sort(), ["add", "link", "refresh", "refresh"]);
  assert.equal((await send(initialized.token, { kind: "import", registrationId: lateRegistration })).status, 409);
  assert.equal((await apply({ kind: "refresh", participantId: participant.id, registrationId: registration, field: "heldLevel" })).status, 200);
  const updated = (await view()).participants.find(entry => entry.id === participant.id)!;
  assert.equal(updated.snapshot.profile.heldLevel, "N3");
  assert.equal(updated.snapshot.profile.lastCaci, null);
  assert.equal(updated.present, true);
  assert.equal((await apply({ kind: "import", registrationId: lateRegistration })).status, 200);

  database.prepare("UPDATE outing_registration SET status = 'cancelled' WHERE id = ?").run(registration);
  assert.equal((await view()).changes.some(change => change.kind === "cancelled"), true);
  assert.equal((await apply({ kind: "remove", participantId: participant.id })).status, 200);
  database.prepare("UPDATE outing_registration SET status = 'confirmed' WHERE id = ?").run(registration);
  assert.equal((await view()).changes.some(change => change.candidate.id === registration), false);
  database.prepare("UPDATE outing SET reserved_device_id = ? WHERE id = ?").run(randomUUID(), outing);
  assert.equal((await apply({ kind: "restore", participantId: participant.id })).status, 423);

  const audit = database.prepare("SELECT action, field FROM safety_mutation ORDER BY revision").all();
  assert.deepEqual(audit.map(row => row.action), ["initialize", "add_guest", "add_member", "refresh", "import", "remove"]);
  assert.equal(audit[3].field, "heldLevel");
  const history = database.prepare("SELECT contents FROM safety_snapshot WHERE participant_id = ? ORDER BY number").all(participant.id);
  assert.deepEqual(history.map(row => JSON.parse(row.contents as string).profile.heldLevel), ["N2", "N3"]);
});

test("un échec SQLite annule ses écritures et libère la connexion pour la transaction suivante", async t => {
  const database = openSqliteDatabase(":memory:");
  t.after(() => database.close());
  await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
  const outing = randomUUID();
  database.prepare(`INSERT INTO outing (id, director_id, status, starts_on, registration_token)
    VALUES (?, '00000000-0000-0000-0000-000000000001', 'published', '2030-06-01', ?)`)
    .run(outing, randomUUID());
  let markEntered = () => {};
  let resume = () => {};
  const entered = new Promise<void>(resolve => { markEntered = resolve; });
  const resumed = new Promise<void>(resolve => { resume = resolve; });
  const first = sqliteSafetyStore(database).transact(outing, async () => {
    database.prepare("INSERT INTO member (id, first_name, last_name) VALUES ('rolled-back', 'Camille', 'Exemple')").run();
    markEntered();
    await resumed;
    throw new Error("Échec de test attendu");
  });
  await entered;
  const second = sqliteSafetyStore(database).transact(outing, async () => {
    assert.equal(database.prepare("SELECT id FROM member WHERE id = 'rolled-back'").get(), undefined);
    return "connexion disponible";
  });
  const results = Promise.all([assert.rejects(first, /Échec de test attendu/), second]);
  resume();
  assert.equal((await results)[1], "connexion disponible");
});
