import { defaultAppSettings, normalizeAppSettings } from "../domain/settings.ts";
import type { AppSettings } from "../domain/settings.ts";

export type SettingsStore = {
  get(): Promise<AppSettings>;
  save(settings: AppSettings): Promise<AppSettings>;
};

export function settings(store: SettingsStore) {
  return {
    get: () => store.get(),
    save: (input: AppSettings) => store.save(normalizeAppSettings({ ...defaultAppSettings, ...input })),
  };
}

export type SettingsService = ReturnType<typeof settings>;
