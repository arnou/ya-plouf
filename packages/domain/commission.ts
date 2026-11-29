export type Commission = {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
};

export type CommissionMember = {
  memberId: string;
  firstName: string;
  lastName: string;
  role: string;
  joinedAt: string;
};

export type CommissionDetail = Commission & { members: CommissionMember[] };

export type CommissionInput = { name: string; description: string | null };

export function normalizeCommissionInput(input: CommissionInput): CommissionInput {
  return { name: input.name.trim(), description: input.description?.trim() || null };
}

export function validateCommissionInput(input: CommissionInput): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push("name_required");
  if (input.name.trim().length > 150) errors.push("name_too_long");
  if (input.description && input.description.trim().length > 2_000) errors.push("description_too_long");
  return errors;
}
