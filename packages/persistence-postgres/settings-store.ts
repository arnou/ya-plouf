import type { Pool } from "pg";
import { defaultAppSettings } from "../domain/settings.ts";
import type { AppSettings } from "../domain/settings.ts";
import type { SettingsStore } from "../application/settings.ts";

export function postgresSettingsStore(pool: Pool): SettingsStore {
  return {
    async get() {
      const { rows } = await pool.query<{ key: string; value: string }>("SELECT key, value FROM app_setting");
      const values = Object.fromEntries(rows.map(row => [row.key, row.value]));
      return {
        appIconData: values.appIconData ?? defaultAppSettings.appIconData,
        emailFrom: values.emailFrom ?? defaultAppSettings.emailFrom,
        outingsEmail: values.outingsEmail ?? defaultAppSettings.outingsEmail,
        wetsuitSizes: values.wetsuitSizes ? JSON.parse(values.wetsuitSizes) as string[] : defaultAppSettings.wetsuitSizes,
      };
    },
    async save(settings: AppSettings) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        for (const [key, value] of Object.entries(settings)) {
          await client.query(
            `INSERT INTO app_setting (key, value, updated_at) VALUES ($1, $2, now())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
            [key, key === "wetsuitSizes" ? JSON.stringify(value) : value],
          );
        }
        await client.query("COMMIT");
        return settings;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
