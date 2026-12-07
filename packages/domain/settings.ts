export type AppSettings = {
  appIconData: string | null;
  emailFrom: string | null;
  outingsEmail: string | null;
  wetsuitSizes: string[];
};

export const defaultAppSettings: AppSettings = {
  appIconData: null,
  emailFrom: null,
  outingsEmail: null,
  wetsuitSizes: ["Homme S", "Homme M", "Homme L", "Homme XL", "Femme S", "Femme M", "Femme L", "Femme XL"],
};

export function normalizeAppSettings(input: AppSettings): AppSettings {
  return {
    appIconData: input.appIconData || null,
    emailFrom: input.emailFrom?.trim().toLowerCase() || null,
    outingsEmail: input.outingsEmail?.trim().toLowerCase() || null,
    wetsuitSizes: [...new Set(input.wetsuitSizes.map(size => size.trim()).filter(Boolean))],
  };
}
