import { z } from "zod";

export const outingInputSchema = z.object({
  location: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5_000).nullable().optional().transform(value => value || null),
  organizer: z.string().trim().max(200).nullable().optional().transform(value => value || null),
  divingDirector: z.string().trim().max(200).nullable().optional().transform(value => value || null),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meetingTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional().transform(value => value || null),
  diveTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional().transform(value => value || null),
  capacity: z.number().int().min(1).max(10_000).nullable().optional().transform(value => value ?? null),
  registrationDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().transform(value => value || null),
  status: z.enum(["draft", "published", "closed", "preparing", "in_progress", "completed", "archived", "cancelled"]),
});

export type OutingInputRequest = z.infer<typeof outingInputSchema>;
