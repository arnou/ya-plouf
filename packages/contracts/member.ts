import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional().transform(value => value || null);

export const memberInputSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: optionalText(320),
  phone: optionalText(50),
  heldLevel: optionalText(100),
  qualifications: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  lastCaci: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().transform(value => value || null),
  photoData: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif);base64,/).nullable().optional().transform(value => value || null),
});

export const memberUpdateSchema = memberInputSchema;
export type MemberInputRequest = z.infer<typeof memberInputSchema>;
