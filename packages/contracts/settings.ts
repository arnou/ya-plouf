import { z } from "zod";

const email = z.string().trim().email().max(320).nullable().optional().transform(value => value || null);
export const settingsSchema = z.object({
  appIconData: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif|svg\+xml);base64,/).nullable().optional().transform(value => value || null),
  emailFrom: email,
  outingsEmail: email,
  wetsuitSizes: z.array(z.string().trim().min(1).max(80)).max(100).default(["Homme S", "Homme M", "Homme L", "Homme XL", "Femme S", "Femme M", "Femme L", "Femme XL"]),
}).strict();

export type SettingsRequest = z.infer<typeof settingsSchema>;
