import { migrateSqliteDatabase, openSqliteDatabase, sqliteDatabasePath } from "../packages/persistence-sqlite/database.ts";

const database = openSqliteDatabase(sqliteDatabasePath(process.env.DATABASE_PATH));
try {
  await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
  console.log("Migrations SQLite appliquées.");
} finally {
  database.close();
}
