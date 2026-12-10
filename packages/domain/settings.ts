import { defaultRegistrationOptions } from "./registration.ts";

export type AppSettings = {
  appIconData: string | null;
  emailFrom: string | null;
  outingsEmail: string | null;
  wetsuitSizes: string[];
  blockOptions: string[];
  stabOptions: string[];
  travelOptions: string[];
};

export const defaultAppSettings: AppSettings = {
  appIconData: null,
  emailFrom: null,
  outingsEmail: null,
  wetsuitSizes: ["Homme S", "Homme M", "Homme L", "Homme XL", "Femme S", "Femme M", "Femme L", "Femme XL"],
  blockOptions: defaultRegistrationOptions.blocks,
  stabOptions: defaultRegistrationOptions.stab,
  travelOptions: defaultRegistrationOptions.travel,
};

export function normalizeAppSettings(input: AppSettings): AppSettings {
  return {
    appIconData: input.appIconData || null,
    emailFrom: input.emailFrom?.trim().toLowerCase() || null,
    outingsEmail: input.outingsEmail?.trim().toLowerCase() || null,
    wetsuitSizes: [...new Set(input.wetsuitSizes.map(size => size.trim()).filter(Boolean))],
    blockOptions: [...new Set(input.blockOptions.map(value => value.trim()).filter(Boolean))],
    stabOptions: [...new Set(input.stabOptions.map(value => value.trim()).filter(Boolean))],
    travelOptions: [...new Set(input.travelOptions.map(value => value.trim()).filter(Boolean))],
  };
}
