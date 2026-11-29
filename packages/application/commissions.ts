import { normalizeCommissionInput, validateCommissionInput } from "../domain/commission.ts";
import type { Commission, CommissionDetail, CommissionInput, CommissionMember } from "../domain/commission.ts";

export type CommissionStore = {
  list(): Promise<Commission[]>;
  get(id: string): Promise<CommissionDetail | null>;
  create(id: string, input: CommissionInput, now: string): Promise<Commission>;
  update(id: string, input: CommissionInput, now: string): Promise<Commission | null>;
  addMember(commissionId: string, membershipId: string, memberId: string, role: string, now: string): Promise<CommissionMember | "duplicate" | "member_not_found" | null>;
  removeMember(commissionId: string, memberId: string): Promise<boolean>;
};

export class CommissionError extends Error {
  readonly code: "not_found" | "invalid_commission" | "member_not_found" | "duplicate_member";

  constructor(code: CommissionError["code"]) {
    super(code);
    this.code = code;
  }
}

export function commissions(store: CommissionStore, now: () => string, id: () => string) {
  function checked(input: CommissionInput): CommissionInput {
    const normalized = normalizeCommissionInput(input);
    if (validateCommissionInput(normalized).length > 0) throw new CommissionError("invalid_commission");
    return normalized;
  }

  return {
    list: () => store.list(),
    get: async (commissionId: string) => {
      const commission = await store.get(commissionId);
      if (!commission) throw new CommissionError("not_found");
      return commission;
    },
    create: (input: CommissionInput) => store.create(id(), checked(input), now()),
    update: async (commissionId: string, input: CommissionInput) => {
      const commission = await store.update(commissionId, checked(input), now());
      if (!commission) throw new CommissionError("not_found");
      return commission;
    },
    addMember: async (commissionId: string, memberId: string, role?: string | null) => {
      const result = await store.addMember(commissionId, id(), memberId, role?.trim() || "Membre", now());
      if (result === null) throw new CommissionError("not_found");
      if (result === "member_not_found") throw new CommissionError("member_not_found");
      if (result === "duplicate") throw new CommissionError("duplicate_member");
      return result;
    },
    removeMember: async (commissionId: string, memberId: string) => {
      const removed = await store.removeMember(commissionId, memberId);
      if (!removed) throw new CommissionError("not_found");
    },
  };
}

export type CommissionService = ReturnType<typeof commissions>;
