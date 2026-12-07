import { normalizeOutingInput, validateOutingInput } from "../domain/outing.ts";
import type { Outing, OutingInput } from "../domain/outing.ts";

export type OutingStore = {
  list(): Promise<Outing[]>;
  get(id: string): Promise<Outing | null>;
  getByRegistrationToken(token: string): Promise<Outing | null>;
  create(id: string, input: OutingInput, directorId: string): Promise<Outing>;
  update(id: string, input: OutingInput): Promise<Outing | null>;
  remove(id: string): Promise<"removed" | "not_found" | "used">;
};

export class OutingError extends Error {
  readonly code: "not_found" | "invalid_outing" | "used";
  constructor(code: OutingError["code"]) { super(code); this.code = code; }
}

export function outings(store: OutingStore, id: () => string, directorId: string) {
  function checked(input: OutingInput): OutingInput {
    const normalized = normalizeOutingInput(input);
    if (validateOutingInput(normalized).length) throw new OutingError("invalid_outing");
    return normalized;
  }
  return {
    list: () => store.list(),
    get: async (outingId: string) => {
      const outing = await store.get(outingId);
      if (!outing) throw new OutingError("not_found");
      return outing;
    },
    getByRegistrationToken: async (token: string) => store.getByRegistrationToken(token),
    create: (input: OutingInput) => store.create(id(), checked(input), directorId),
    update: async (outingId: string, input: OutingInput) => {
      const outing = await store.update(outingId, checked(input));
      if (!outing) throw new OutingError("not_found");
      return outing;
    },
    remove: async (outingId: string) => {
      const result = await store.remove(outingId);
      if (result === "not_found") throw new OutingError("not_found");
      if (result === "used") throw new OutingError("used");
    },
  };
}

export type OutingService = ReturnType<typeof outings>;
