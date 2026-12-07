export type OutingStatus = "draft" | "published" | "closed" | "preparing" | "in_progress" | "completed" | "archived" | "cancelled";
export const OUTING_STATUSES = ["draft", "published", "closed", "preparing", "in_progress", "completed", "archived", "cancelled"] as const;

export type Outing = {
  id: string;
  location: string;
  description: string | null;
  organizer: string | null;
  divingDirector: string | null;
  startsOn: string;
  meetingTime: string | null;
  diveTime: string | null;
  capacity: number | null;
  registrationDeadline: string | null;
  status: OutingStatus;
  directorId: string;
  registrationToken: string;
};

export type OutingInput = Omit<Outing, "id" | "status" | "directorId" | "registrationToken" | "description" | "organizer" | "divingDirector"> & { status: OutingStatus; description?: string | null; organizer?: string | null; divingDirector?: string | null };

export function normalizeOutingInput(input: OutingInput): OutingInput {
  return { ...input, location: input.location.trim(), description: input.description?.trim() || null, organizer: input.organizer?.trim() || null, divingDirector: input.divingDirector?.trim() || null, meetingTime: input.meetingTime?.trim() || null, diveTime: input.diveTime?.trim() || null, registrationDeadline: input.registrationDeadline?.trim() || null };
}

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
}

export function validateOutingInput(input: OutingInput): string[] {
  const errors: string[] = [];
  if (!input.location.trim()) errors.push("location_required");
  if (input.location.trim().length > 200) errors.push("location_too_long");
  if (input.description && input.description.length > 5_000) errors.push("description_too_long");
  if (input.organizer && input.organizer.length > 200) errors.push("organizer_too_long");
  if (input.divingDirector && input.divingDirector.length > 200) errors.push("diving_director_too_long");
  if (!isValidCalendarDate(input.startsOn)) errors.push("invalid_starts_on");
  if (input.registrationDeadline && !isValidCalendarDate(input.registrationDeadline)) errors.push("invalid_registration_deadline");
  if (input.meetingTime && !/^\d{2}:\d{2}$/.test(input.meetingTime)) errors.push("invalid_meeting_time");
  if (input.diveTime && !/^\d{2}:\d{2}$/.test(input.diveTime)) errors.push("invalid_dive_time");
  if (input.capacity !== null && (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 10_000)) errors.push("invalid_capacity");
  if (!OUTING_STATUSES.includes(input.status)) errors.push("invalid_status");
  return errors;
}
