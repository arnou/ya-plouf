import type { DatabaseSync } from "node:sqlite";
import { defaultAppSettings } from "../domain/settings.ts";
import type { AppSettings } from "../domain/settings.ts";
import type { SettingsStore } from "../application/settings.ts";

export function sqliteSettingsStore(database: DatabaseSync): SettingsStore {
  return {
    async get() {
      const rows = database.prepare("SELECT key, value FROM app_setting").all() as { key: string; value: string | null }[];
      const values = Object.fromEntries(rows.map(row => [row.key, row.value]));
      return {
        appIconData: values.appIconData ?? defaultAppSettings.appIconData,
        emailFrom: values.emailFrom ?? defaultAppSettings.emailFrom,
        outingsEmail: values.outingsEmail ?? defaultAppSettings.outingsEmail,
        wetsuitSizes: values.wetsuitSizes ? JSON.parse(values.wetsuitSizes) as string[] : defaultAppSettings.wetsuitSizes,
      };
    },
    async save(settings: AppSettings) {
      database.exec("BEGIN IMMEDIATE");
      try {
        for (const [key, value] of Object.entries(settings)) {
          database.prepare(`INSERT INTO app_setting (key, value) VALUES (?, ?)
            ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`)
            .run(key, typeof value === "string" || value === null ? value : JSON.stringify(value));
        }
        database.exec("COMMIT");
        return settings;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
