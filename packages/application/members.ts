import { defaultCaciValidUntil, normalizeMemberInput, validateMemberInput } from "../domain/member.ts";
import type { Member, MemberInput, MemberStatus } from "../domain/member.ts";

export type MemberStore = {
  list(includeArchived: boolean, query?: string): Promise<Member[]>;
  get(id: string): Promise<Member | null>;
  create(id: string, input: MemberInput, now: string): Promise<Member>;
  update(id: string, input: MemberInput, now: string): Promise<Member | null>;
  setStatus(id: string, status: MemberStatus, now: string): Promise<Member | null>;
  validateCaci(id: string, now: string, validatedBy: string): Promise<Member | null>;
};

export class MemberError extends Error {
  readonly code: "not_found" | "invalid_member";

  constructor(code: "not_found" | "invalid_member") {
    super(code);
    this.code = code;
  }
}

export function members(store: MemberStore, now: () => string, id: () => string) {
  function checked(input: MemberInput): MemberInput {
    const normalized = normalizeMemberInput(input);
    if (validateMemberInput(normalized).length > 0) throw new MemberError("invalid_member");
    return { ...normalized, caciValidUntil: normalized.caciValidUntil ?? defaultCaciValidUntil(normalized.lastCaci!) };
  }

  return {
    list: (includeArchived: boolean, query?: string) => store.list(includeArchived, query?.trim() || undefined),
    get: async (memberId: string) => {
      const member = await store.get(memberId);
      if (!member) throw new MemberError("not_found");
      return member;
    },
    create: (input: MemberInput) => store.create(id(), checked(input), now()),
    update: async (memberId: string, input: MemberInput) => {
      const member = await store.update(memberId, checked(input), now());
      if (!member) throw new MemberError("not_found");
      return member;
    },
    archive: async (memberId: string) => {
      const member = await store.setStatus(memberId, "archived", now());
      if (!member) throw new MemberError("not_found");
      return member;
    },
    restore: async (memberId: string) => {
      const member = await store.setStatus(memberId, "active", now());
      if (!member) throw new MemberError("not_found");
      return member;
    },
    validateCaci: async (memberId: string, validatedBy: string) => {
      const member = await store.validateCaci(memberId, now(), validatedBy);
      if (!member) throw new MemberError("not_found");
      return member;
    },
  };
}

export type MemberService = ReturnType<typeof members>;
