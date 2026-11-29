import { z } from "zod";
import { uuid } from "./safety-sheet.ts";

export const commissionInputSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2_000).nullable().optional().transform(value => value || null),
});

export const commissionMemberInputSchema = z.object({
  memberId: uuid,
  role: z.string().trim().max(150).nullable().optional().transform(value => value || null),
});
