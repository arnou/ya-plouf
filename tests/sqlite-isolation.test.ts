import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { migrateSqliteDatabase, openSqliteDatabase } from "../packages/persistence-sqlite/database.ts";

test("les migrations SQLite sont idempotentes, persistantes et isolées par fichier", async t => {
  const directory = mkdtempSync(join(tmpdir(), "ya-plouf-sqlite-"));
  const firstPath = join(directory, "first.sqlite");
  let first = openSqliteDatabase(firstPath);
  const second = openSqliteDatabase(join(directory, "second.sqlite"));
  t.after(() => { first.close(); second.close(); rmSync(directory, { recursive: true, force: true }); });
  const migrations = new URL("../migrations/sqlite/", import.meta.url);
  await migrateSqliteDatabase(first, migrations);
  await migrateSqliteDatabase(second, migrations);

  await t.test("réappliquer les migrations conserve les données et le registre", async () => {
    first.prepare("INSERT INTO member (id, first_name, last_name) VALUES ('fictional-member', 'Camille', 'Exemple')").run();
    const applied = first.prepare("SELECT filename, applied_at FROM schema_migration ORDER BY filename").all();
    assert.ok(applied.length > 0);
    await migrateSqliteDatabase(first, migrations);
    await migrateSqliteDatabase(first, migrations);
    assert.deepEqual(first.prepare("SELECT filename, applied_at FROM schema_migration ORDER BY filename").all(), applied);
    assert.equal(first.prepare("SELECT count(*) AS count FROM member").get()?.count, 1);
  });

  await t.test("un autre fichier ne partage pas les données et une réouverture les conserve", () => {
    assert.equal(second.prepare("SELECT count(*) AS count FROM member").get()?.count, 0);
    first.close();
    first = openSqliteDatabase(firstPath);
    assert.equal(first.prepare("SELECT first_name FROM member WHERE id = 'fictional-member'").get()?.first_name, "Camille");
    assert.throws(() => first.prepare("INSERT INTO app_session (token_digest, user_id, expires_at) VALUES ('fictional-token', 'missing-user', '2030-01-01')").run(), /FOREIGN KEY/);
  });

  await t.test("une migration en échec ne conserve ni ses écritures ni son entrée de registre", async () => {
    writeFileSync(join(directory, "9999_failure.sql"), "CREATE TABLE rollback_marker (id TEXT); INSERT INTO missing_table VALUES ('test');");
    await assert.rejects(migrateSqliteDatabase(first, pathToFileURL(`${directory}/`)), /missing_table/);
    assert.equal(first.prepare("SELECT name FROM sqlite_master WHERE name = 'rollback_marker'").get(), undefined);
    assert.equal(first.prepare("SELECT filename FROM schema_migration WHERE filename = '9999_failure.sql'").get(), undefined);
    assert.equal(first.prepare("SELECT count(*) AS count FROM member").get()?.count, 1);
  });
});
