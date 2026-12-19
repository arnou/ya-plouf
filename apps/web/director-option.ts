import type { Member } from "../../packages/domain/member.ts";

export function directorOption(member: Pick<Member, "firstName" | "lastName" | "heldLevel" | "teachingLevel">) {
  const { firstName, lastName, heldLevel, teachingLevel } = member;
  const value = `${firstName} ${lastName}`;
  if (teachingLevel === "MF1" || teachingLevel === "MF2") {
    return { value, label: `${value} — ${teachingLevel} (Exploration & Formation)` };
  }
  if (heldLevel === "N5" || heldLevel === "N5-DP") {
    return { value, label: `${value} — P5 (Exploration)` };
  }
  return null;
}
