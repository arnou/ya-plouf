import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
const sourcePath = resolve(process.env.DATABASE_PATH?.trim() || "./data/ya-plouf.db");
const directory = await mkdtemp(join(tmpdir(), "ya-plouf-restore-check-"));
const restoredPath = join(directory, "restored.db");
try {
  await copyFile(sourcePath, restoredPath);
  const restored = new DatabaseSync(restoredPath);
  try {
    const integrity = restored.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
    if (integrity.integrity_check !== "ok") throw new Error(`Contrôle d’intégrité SQLite échoué : ${integrity.integrity_check}`);
    const tables = restored.prepare("SELECT count(*) AS count FROM sqlite_master WHERE type = 'table' AND name IN ('member', 'outing', 'safety_sheet')").get() as { count: number };
    if (tables.count !== 3) throw new Error("La copie restaurée ne contient pas les tables métier attendues.");
    console.log("Copie de sauvegarde restaurée dans un fichier temporaire et contrôlée (integrity_check: ok).");
  } finally {
    restored.close();
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}
