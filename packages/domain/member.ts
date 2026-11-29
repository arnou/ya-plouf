export type MemberStatus = "active" | "archived";
export const FFESSM_LEVELS = ["Débutant", "N1", "PE40", "N2", "PE60", "N3", "N4-GP", "N5-DP"] as const;
export const MEMBER_COMPETENCIES = ["RIFAP", "ANTEOR", "Nitrox", "Nitrox confirmé", "E1", "E2", "MF1", "MF2", "Permis BE", "Permis côtier"] as const;

export type Member = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  heldLevel: string | null;
  qualifications: string[];
  lastCaci: string | null;
  photoData: string | null;
  status: MemberStatus;
  createdAt: string;
  updatedAt: string;
};

export type MemberInput = Omit<Member, "id" | "status" | "createdAt" | "updatedAt">;

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function normalizeMemberInput(input: MemberInput): MemberInput {
  return {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    heldLevel: input.heldLevel?.trim() || null,
    qualifications: input.qualifications.map(value => value.trim()).filter(Boolean),
    lastCaci: input.lastCaci?.trim() || null,
    photoData: input.photoData || null,
  };
}

export function validateMemberInput(input: MemberInput): string[] {
  const errors: string[] = [];
  if (!input.firstName.trim()) errors.push("first_name_required");
  if (!input.lastName.trim()) errors.push("last_name_required");
  if (input.firstName.trim().length > 100) errors.push("first_name_too_long");
  if (input.lastName.trim().length > 100) errors.push("last_name_too_long");
  if (input.email && input.email.trim().length > 320) errors.push("email_too_long");
  if (input.phone && input.phone.trim().length > 50) errors.push("phone_too_long");
  if (input.heldLevel && input.heldLevel.trim().length > 100) errors.push("held_level_too_long");
  if (input.qualifications.length > 20) errors.push("too_many_qualifications");
  if (input.qualifications.some(value => value.trim().length > 100)) errors.push("qualification_too_long");
  if (input.qualifications.includes("RIFAP") && input.qualifications.includes("ANTEOR")) errors.push("exclusive_first_aid_competencies");
  if (input.qualifications.includes("Nitrox") && input.qualifications.includes("Nitrox confirmé")) errors.push("exclusive_nitrox_competencies");
  if (["E1", "E2", "MF1", "MF2"].filter(value => input.qualifications.includes(value)).length > 1) errors.push("exclusive_supervision_competencies");
  const heldLevel = input.heldLevel?.trim();
  if (heldLevel && !FFESSM_LEVELS.includes(heldLevel as typeof FFESSM_LEVELS[number])) errors.push("invalid_held_level");
  if (input.lastCaci && !isValidCalendarDate(input.lastCaci.trim())) errors.push("invalid_last_caci");
  if (input.photoData && (!input.photoData.startsWith("data:image/") || input.photoData.length > 7_000_000)) errors.push("invalid_photo");
  return errors;
}
