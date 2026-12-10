import { z } from "zod";
import { defaultAppSettings } from "../domain/settings.ts";

const email = z.string().trim().email().max(320).nullable().optional().transform(value => value || null);
export const settingsSchema = z.object({
  appIconData: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif|svg\+xml);base64,/).nullable().optional().transform(value => value || null),
  emailFrom: email,
  outingsEmail: email,
  wetsuitSizes: z.array(z.string().trim().min(1).max(80)).max(100).default(defaultAppSettings.wetsuitSizes),
  blockOptions: z.array(z.string().trim().min(1).max(80)).max(100).default(defaultAppSettings.blockOptions),
  stabOptions: z.array(z.string().trim().min(1).max(80)).max(100).default(defaultAppSettings.stabOptions),
  travelOptions: z.array(z.string().trim().min(1).max(120)).max(100).default(defaultAppSettings.travelOptions),
}).strict();

export type SettingsRequest = z.infer<typeof settingsSchema>;
