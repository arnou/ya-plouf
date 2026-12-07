export type AppSettings = {
  appIconData: string | null;
  emailFrom: string | null;
  outingsEmail: string | null;
};

export const defaultAppSettings: AppSettings = {
  appIconData: null,
  emailFrom: null,
  outingsEmail: null,
};

export function normalizeAppSettings(input: AppSettings): AppSettings {
  return {
    appIconData: input.appIconData || null,
    emailFrom: input.emailFrom?.trim().toLowerCase() || null,
    outingsEmail: input.outingsEmail?.trim().toLowerCase() || null,
  };
}
