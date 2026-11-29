import assert from "node:assert/strict";
import test from "node:test";
import { commissions } from "../packages/application/commissions.ts";
import type { Commission, CommissionDetail, CommissionInput, CommissionMember } from "../packages/domain/commission.ts";

function store() {
  const records = new Map<string, CommissionDetail>();
  return {
    list: async () => [...records.values()],
    get: async (id: string) => records.get(id) ?? null,
    create: async (id: string, input: CommissionInput, now: string) => {
      const commission: CommissionDetail = { id, name: input.name, description: input.description ?? "", memberCount: 0, createdAt: now, updatedAt: now, members: [] };
      records.set(id, commission);
      return commission satisfies Commission;
    },
    update: async (id: string, input: CommissionInput, now: string) => {
      const current = records.get(id);
      if (!current) return null;
      const commission = { ...current, name: input.name, description: input.description ?? "", updatedAt: now };
      records.set(id, commission);
      return commission satisfies Commission;
    },
    addMember: async (commissionId: string, membershipId: string, memberId: string, role: string, now: string) => {
      const commission = records.get(commissionId);
      if (!commission) return null;
      if (commission.members.some(member => member.memberId === memberId)) return "duplicate" as const;
      const member: CommissionMember = { memberId, firstName: "Camille", lastName: "Exemple", role, joinedAt: now };
      commission.members.push(member);
      commission.memberCount = commission.members.length;
      return member;
    },
    removeMember: async (commissionId: string, memberId: string) => {
      const commission = records.get(commissionId);
      if (!commission) return false;
      const before = commission.members.length;
      commission.members = commission.members.filter(member => member.memberId !== memberId);
      commission.memberCount = commission.members.length;
      return before !== commission.members.length;
    },
  };
}

test("crée une commission et ajoute un membre avec un rôle par défaut ou personnalisé", async () => {
  const service = commissions(store(), () => "2030-01-01T00:00:00.000Z", (() => { let count = 0; return () => `id-${++count}`; })());
  const commission = await service.create({ name: "  Technique ", description: null });
  const member = await service.addMember(commission.id, "member-1");
  assert.equal(member.role, "Membre");
  const second = await service.addMember(commission.id, "member-2", "Président");
  assert.equal(second.role, "Président");
});

test("refuse le doublon d'un membre dans une commission", async () => {
  const service = commissions(store(), () => "2030-01-01T00:00:00.000Z", (() => { let count = 0; return () => `id-${++count}`; })());
  const commission = await service.create({ name: "Technique", description: null });
  await service.addMember(commission.id, "member-1");
  await assert.rejects(() => service.addMember(commission.id, "member-1"));
});
