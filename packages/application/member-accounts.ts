export type LinkedMember = { id: string; firstName: string; lastName: string; photoData?: string | null };

export interface MemberAccountStore {
  roleForUser(userId: string): Promise<string | null>;
  membersForUser(userId: string): Promise<LinkedMember[]>;
  bootstrapAdmin(input: { memberId: string; email: string; id: string; now: string }): Promise<{ userId: string; member: LinkedMember } | null>;
  createInvitation(input: { tokenDigest: string; memberId: string; email: string; expiresAt: string; createdAt: string; createdBy: string }): Promise<boolean>;
  redeemInvitation(input: { tokenDigest: string; userId: string; email: string; now: string }): Promise<LinkedMember | null>;
}
