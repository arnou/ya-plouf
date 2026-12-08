import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export function openSqliteDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(resolve(path)), { recursive: true });
  const database = new DatabaseSync(path);
  database.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  return database;
}

export async function migrateSqliteDatabase(database: DatabaseSync, directory: URL): Promise<void> {
  database.exec(`CREATE TABLE IF NOT EXISTS schema_migration (
    filename TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`);

  const files = (await readdir(directory)).filter(filename => /^\d+_.+\.sql$/.test(filename)).sort();
  for (const filename of files) {
    if (database.prepare("SELECT 1 FROM schema_migration WHERE filename = ?").get(filename)) continue;
    const sql = await readFile(new URL(filename, directory), "utf8");
    database.exec("BEGIN IMMEDIATE");
    try {
      database.exec(sql);
      database.prepare("INSERT INTO schema_migration (filename) VALUES (?)").run(filename);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }
}

export function sqliteDatabasePath(value: string | undefined): string {
  const path = value?.trim() || "./data/ya-plouf.db";
  return path === ":memory:" ? path : resolve(path);
}
