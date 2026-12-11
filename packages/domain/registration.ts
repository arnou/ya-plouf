export const REGISTRATION_BLOCKS = ["blocks", "regulator", "stab", "wetsuit", "travel"] as const;
export type RegistrationBlock = typeof REGISTRATION_BLOCKS[number];

export const defaultRegistrationOptions = {
  blocks: ["12 litres", "15 litres"],
  regulator: ["Oui", "Non"],
  stab: ["Non", "XS", "S", "M", "M/L", "L", "XL"],
  travel: ["Camion du club", "Par mes propres moyens", "Je peux covoiturer", "Je souhaite bénéficier d’un covoiturage", "À définir"],
};

export type RegistrationForm = {
  enabled: boolean;
  blocks: RegistrationBlock[];
  options: {
    blocks: string[];
    regulator: string[];
    stab: string[];
    travel: string[];
  };
};

export const defaultRegistrationForm: RegistrationForm = {
  enabled: false,
  blocks: ["blocks", "regulator", "stab", "wetsuit", "travel"],
  options: defaultRegistrationOptions,
};

export type Registration = {
  id: string;
  outingId: string;
  memberId: string;
  status: "confirmed" | "waitlisted" | "cancelled";
  answers: Record<string, string>;
  firstName: string;
  lastName: string;
  caciValidUntil: string | null;
  caciValidatedAt: string | null;
  memberProfile: {
    heldLevel: string | null;
    teachingLevel: string | null;
    qualifications: string[];
    photoData: string | null;
  };
};
