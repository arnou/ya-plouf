export const REGISTRATION_BLOCKS = ["blocks", "regulator", "stab", "wetsuit", "travel", "carpoolSeats"] as const;
export type RegistrationBlock = typeof REGISTRATION_BLOCKS[number];

export type RegistrationForm = {
  enabled: boolean;
  blocks: RegistrationBlock[];
  options: {
    blocks: string[];
    regulator: string[];
    stab: string[];
    wetsuit: string[];
    travel: string[];
    carpoolSeats: string[];
  };
};

export const defaultRegistrationForm: RegistrationForm = {
  enabled: false,
  blocks: ["blocks", "regulator", "stab", "travel", "carpoolSeats"],
  options: {
    blocks: ["12 litres", "15 litres"],
    regulator: ["Oui", "Non"],
    stab: ["Non", "XS", "S", "M", "M/L", "L", "XL"],
    wetsuit: ["Homme S", "Homme M", "Homme L", "Homme XL", "Femme S", "Femme M", "Femme L", "Femme XL"],
    travel: ["Camion du club", "Par mes propres moyens", "Je peux covoiturer", "Je souhaite bénéficier d’un covoiturage", "À définir"],
    carpoolSeats: ["1", "2", "3", "4"],
  },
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
};
