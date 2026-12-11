export type MemberStatus = "active" | "archived";
export const FFESSM_LEVELS = ["Débutant", "N1", "PE40", "PA20", "N2", "PE60", "PA40", "N3", "N4-GP", "N5-DP"] as const;
export const TEACHING_LEVELS = ["Initiateur", "MF1", "MF2"] as const;
export const MEMBER_COMPETENCIES = ["RIFAP", "ANTEOR", "Nitrox", "Nitrox confirmé", "Permis BE", "Permis côtier", "Permis hauturier"] as const;

export function effectiveTeachingLevel(heldLevel: string | null, teachingLevel: string | null): string | null {
  if (teachingLevel === "MF1" || teachingLevel === "MF2") return teachingLevel;
  if (teachingLevel !== "Initiateur" && teachingLevel !== "E1" && teachingLevel !== "E2") return null;
  if (["N2", "N3", "PE60", "PA40"].includes(heldLevel ?? "")) return "E1";
  if (heldLevel === "N4-GP" || heldLevel === "N5-DP") return "E2";
  return null;
}

export type Member = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  heldLevel: string | null;
  teachingLevel: string | null;
  qualifications: string[];
  lastCaci: string | null;
  caciValidUntil: string | null;
  caciObservations: string | null;
  caciAttachmentData: string | null;
  caciAttachmentName: string | null;
  caciValidatedAt: string | null;
  caciValidatedBy: string | null;
  photoData: string | null;
  status: MemberStatus;
  createdAt: string;
  updatedAt: string;
};

export type MemberInput = Omit<Member, "id" | "status" | "createdAt" | "updatedAt" | "caciValidatedAt" | "caciValidatedBy" | "caciAttachmentData" | "caciAttachmentName">
  & { caciAttachmentData?: string | null; caciAttachmentName?: string | null };

export function isValidPhoneNumber(value: string): boolean {
  if (!/^\+?[\d\s().-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  if (value.trimStart().startsWith("+")) return digits.length >= 8 && digits.length <= 15;
  if (digits.startsWith("00")) return digits.length >= 10 && digits.length <= 17;
  return digits.length === 10 || (digits.length === 11 && digits.startsWith("33"));
}

export function isValidEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function defaultCaciValidUntil(lastCaci: string): string {
  const [year, month, day] = lastCaci.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function normalizeMemberInput(input: MemberInput): MemberInput {
  return {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    heldLevel: input.heldLevel?.trim() || null,
    teachingLevel: input.teachingLevel?.trim() || null,
    qualifications: input.qualifications.map(value => value.trim()).filter(Boolean),
    lastCaci: input.lastCaci?.trim() || null,
    caciValidUntil: input.caciValidUntil?.trim() || null,
    caciObservations: input.caciObservations?.trim() || null,
    caciAttachmentData: input.caciAttachmentData || null,
    caciAttachmentName: input.caciAttachmentName?.trim() || null,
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
  if (input.email?.trim() && !isValidEmailAddress(input.email.trim())) errors.push("invalid_email");
  if (input.phone && input.phone.trim().length > 50) errors.push("phone_too_long");
  if (input.phone?.trim() && !isValidPhoneNumber(input.phone.trim())) errors.push("invalid_phone");
  if (!input.heldLevel?.trim()) errors.push("held_level_required");
  if (input.heldLevel && input.heldLevel.trim().length > 100) errors.push("held_level_too_long");
  if (input.teachingLevel && !TEACHING_LEVELS.includes(input.teachingLevel.trim() as typeof TEACHING_LEVELS[number])) errors.push("invalid_teaching_level");
  if (input.qualifications.length > 20) errors.push("too_many_qualifications");
  if (input.qualifications.some(value => value.trim().length > 100)) errors.push("qualification_too_long");
  if (input.qualifications.includes("RIFAP") && input.qualifications.includes("ANTEOR")) errors.push("exclusive_first_aid_competencies");
  if (input.qualifications.includes("Nitrox") && input.qualifications.includes("Nitrox confirmé")) errors.push("exclusive_nitrox_competencies");
  const heldLevel = input.heldLevel?.trim();
  if (heldLevel && !FFESSM_LEVELS.includes(heldLevel as typeof FFESSM_LEVELS[number])) errors.push("invalid_held_level");
  if (!input.lastCaci?.trim()) errors.push("last_caci_required");
  else if (!isValidCalendarDate(input.lastCaci.trim())) errors.push("invalid_last_caci");
  if (input.caciValidUntil && !isValidCalendarDate(input.caciValidUntil.trim())) errors.push("invalid_caci_valid_until");
  if (input.caciObservations && input.caciObservations.trim().length > 2_000) errors.push("caci_observations_too_long");
  if (input.caciAttachmentData && (!input.caciAttachmentData.match(/^data:(application\/pdf|image\/(jpeg|png|webp|gif));base64,/) || input.caciAttachmentData.length > 7_000_000)) errors.push("invalid_caci_attachment");
  if (input.caciAttachmentData && !input.caciAttachmentName?.trim()) errors.push("caci_attachment_name_required");
  if (input.caciAttachmentName && input.caciAttachmentName.trim().length > 255) errors.push("caci_attachment_name_too_long");
  if (input.photoData && (!input.photoData.startsWith("data:image/") || input.photoData.length > 7_000_000)) errors.push("invalid_photo");
  return errors;
}
