import { z } from "zod";
import { isValidEmailAddress, isValidPhoneNumber } from "../domain/member.ts";

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional().transform(value => value || null);

export const memberInputSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: optionalText(320).refine(value => !value || isValidEmailAddress(value), "invalid_email"),
  phone: optionalText(50).refine(value => !value || isValidPhoneNumber(value), "invalid_phone"),
  heldLevel: z.string().trim().min(1).max(100),
  teachingLevel: optionalText(20),
  qualifications: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  lastCaci: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  caciValidUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().transform(value => value || null),
  caciObservations: optionalText(2_000),
  caciAttachmentData: z.string().max(7_000_000).regex(/^data:(application\/pdf|image\/(jpeg|png|webp|gif));base64,/).nullable().optional().transform(value => value || null),
  caciAttachmentName: optionalText(255),
  photoData: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif);base64,/).nullable().optional().transform(value => value || null),
});

export const memberUpdateSchema = memberInputSchema;
export type MemberInputRequest = z.infer<typeof memberInputSchema>;
