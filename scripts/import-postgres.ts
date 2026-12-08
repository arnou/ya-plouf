import pg from "pg";
import { migrateSqliteDatabase, openSqliteDatabase, sqliteDatabasePath } from "../packages/persistence-sqlite/database.ts";

const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl) throw new Error("DATABASE_URL doit pointer vers la base PostgreSQL source.");
const destinationPath = sqliteDatabasePath(process.env.DATABASE_PATH);
const tables = [
  "app_user", "member", "commission", "outing", "commission_member", "outing_registration",
  "outing_registration_form", "outing_member_registration", "safety_sheet", "safety_participant",
  "safety_snapshot", "safety_mutation", "app_setting", "app_session",
];
const pool = new pg.Pool({ connectionString: sourceUrl, max: 1 });
const client = await pool.connect();
const destination = openSqliteDatabase(destinationPath);

try {
  await migrateSqliteDatabase(destination, new URL("../migrations/sqlite/", import.meta.url));
  const existing = destination.prepare(`SELECT
    (SELECT count(*) FROM member) + (SELECT count(*) FROM commission) + (SELECT count(*) FROM outing) +
    (SELECT count(*) FROM safety_sheet) + (SELECT count(*) FROM app_session) +
    (SELECT count(*) FROM app_setting) AS count`).get() as { count: number };
  if (existing.count > 0) throw new Error("La base SQLite cible contient déjà des données métier. Choisir un fichier vierge.");

  await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const availableRows = await client.query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'",
  );
  const available = new Set(availableRows.rows.map(row => row.table_name));
  destination.exec("BEGIN IMMEDIATE");
  try {
    for (const table of tables) {
      if (!available.has(table)) continue;
      const source = await client.query<Record<string, unknown>>(`SELECT * FROM "${table}"`);
      if (source.rows.length === 0) continue;
      const targetColumns = new Set((destination.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map(column => column.name));
      const columns = Object.keys(source.rows[0]!).filter(column => targetColumns.has(column));
      if (columns.length === 0) continue;
      const insert = destination.prepare(`INSERT OR IGNORE INTO "${table}" (${columns.map(column => `"${column}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`);
      for (const row of source.rows) {
        const values = columns.map(column => {
          const value = row[column];
          if (value instanceof Date) return value.toISOString();
          if (typeof value === "boolean") return Number(value);
          if (value !== null && typeof value === "object" && !Buffer.isBuffer(value)) return JSON.stringify(value);
          if (Buffer.isBuffer(value)) return value.toString("base64");
          return value;
        });
        insert.run(...values as never[]);
      }
    }
    destination.exec("COMMIT");
  } catch (error) {
    destination.exec("ROLLBACK");
    throw error;
  }
  await client.query("COMMIT");
  console.log(`Données importées dans ${destinationPath}. Vérifier l’application avant de basculer le service.`);
} catch (error) {
  await client.query("ROLLBACK").catch(() => undefined);
  throw error;
} finally {
  destination.close();
  client.release();
  await pool.end();
}
