import { defaultAppSettings } from "../domain/settings.ts";
import type { AppSettings } from "../domain/settings.ts";
import type { SettingsStore } from "../application/settings.ts";
import { all, statement, type D1Database } from "./database.ts";

export function d1SettingsStore(database: D1Database): SettingsStore {
  return {
    async get() {
      const rows = await all<{ key: string; value: string | null }>(database, "SELECT key, value FROM app_setting");
      const values = Object.fromEntries(rows.map(row => [row.key, row.value]));
      return {
        appIconData: values.appIconData ?? defaultAppSettings.appIconData,
        emailFrom: values.emailFrom ?? defaultAppSettings.emailFrom,
        outingsEmail: values.outingsEmail ?? defaultAppSettings.outingsEmail,
        wetsuitSizes: values.wetsuitSizes ? JSON.parse(values.wetsuitSizes) as string[] : defaultAppSettings.wetsuitSizes,
        blockOptions: values.blockOptions ? JSON.parse(values.blockOptions) as string[] : defaultAppSettings.blockOptions,
        stabOptions: values.stabOptions ? JSON.parse(values.stabOptions) as string[] : defaultAppSettings.stabOptions,
        travelOptions: values.travelOptions ? JSON.parse(values.travelOptions) as string[] : defaultAppSettings.travelOptions,
      };
    },
    async save(settings: AppSettings) {
      const writes = Object.entries(settings).map(([key, value]) => statement(database,
        "INSERT INTO app_setting (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')", key, Array.isArray(value) ? JSON.stringify(value) : value));
      await database.batch(writes);
      return settings;
    },
  };
}
