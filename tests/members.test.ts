import assert from "node:assert/strict";
import test from "node:test";
import { members } from "../packages/application/members.ts";
import type { Member, MemberInput, MemberStatus } from "../packages/domain/member.ts";

function store() {
  const records = new Map<string, Member>();
  return {
    records,
    list: async (includeArchived: boolean, query?: string) => [...records.values()].filter(member =>
      (includeArchived || member.status === "active") && (!query || `${member.firstName} ${member.lastName} ${member.email ?? ""}`.toLowerCase().includes(query.toLowerCase()))),
    get: async (id: string) => records.get(id) ?? null,
    create: async (id: string, input: MemberInput, now: string) => {
      const member: Member = { ...input, id, status: "active", createdAt: now, updatedAt: now };
      records.set(id, member);
      return member;
    },
    update: async (id: string, input: MemberInput, now: string) => {
      const current = records.get(id);
      if (!current) return null;
      const member = { ...current, ...input, updatedAt: now };
      records.set(id, member);
      return member;
    },
    setStatus: async (id: string, status: MemberStatus, now: string) => {
      const current = records.get(id);
      if (!current) return null;
      const member = { ...current, status, updatedAt: now };
      records.set(id, member);
      return member;
    },
  };
}

test("crée, archive et réactive un adhérent sans changer son identifiant", async () => {
  const repository = store();
  const service = members(repository, () => "2030-01-01T00:00:00.000Z", () => "member-1");
  const created = await service.create({
    firstName: " Camille ", lastName: " Exemple ", email: null, phone: null, heldLevel: "N2", qualifications: [], lastCaci: null, photoData: null,
  });
  assert.equal(created.id, "member-1");
  assert.equal((await service.list(false)).length, 1);
  await service.archive(created.id);
  assert.equal((await service.list(false)).length, 0);
  const restored = await service.restore(created.id);
  assert.equal(restored.id, created.id);
  assert.equal((await service.list(false)).length, 1);
});

test("refuse une fiche sans prénom", async () => {
  const repository = store();
  const service = members(repository, () => "2030-01-01T00:00:00.000Z", () => "member-1");
  let caught: unknown;
  try {
    await service.create({
      firstName: " ", lastName: "Exemple", email: null, phone: null, heldLevel: null, qualifications: [], lastCaci: null, photoData: null,
    });
  } catch (error) {
    caught = error;
  }
  assert.equal((caught as { code: string }).code, "invalid_member");
});
