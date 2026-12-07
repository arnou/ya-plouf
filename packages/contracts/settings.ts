import { z } from "zod";

const email = z.string().trim().email().max(320).nullable().optional().transform(value => value || null);
export const settingsSchema = z.object({
  appIconData: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif|svg\+xml);base64,/).nullable().optional().transform(value => value || null),
  emailFrom: email,
  outingsEmail: email,
}).strict();

export type SettingsRequest = z.infer<typeof settingsSchema>;
