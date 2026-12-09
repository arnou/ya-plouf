import type { ReturnTypeOfBetterAuth } from "./better-auth.ts";
import type { MemberAccountStore } from "../../packages/application/member-accounts.ts";

export function betterAuthSession(auth: ReturnTypeOfBetterAuth, memberAccounts: MemberAccountStore, previewMode = false) {
  const previewUserId = "00000000-0000-0000-0000-000000000001";
  async function getSession(request: Request) {
    return auth.api.getSession({ headers: request.headers });
  }

  return {
    async session(request: Request) {
      if (previewMode && request.headers.get("Cookie")?.split(";").some(value => value.trim() === "ya-plouf.preview_session=enabled")) {
        if (await memberAccounts.roleForUser(previewUserId) !== "admin") return null;
        return { authenticated: true as const, authorized: true, userId: previewUserId, name: "Administrateur de preview", email: "preview@example.test", emailVerified: true, role: "admin", members: await memberAccounts.membersForUser(previewUserId), preview: true };
      }
      const session = await getSession(request);
      if (!session) return null;
      const role = await memberAccounts.roleForUser(session.user.id);
      const members = await memberAccounts.membersForUser(session.user.id);
      return {
        authenticated: true as const,
        authorized: role === "admin" || members.length > 0,
        userId: session.user.id,
        name: session.user.name,
        email: session.user.email,
        emailVerified: session.user.emailVerified,
        preview: false,
        role: role ?? "unlinked",
        members,
      };
    },
    async authenticate(request: Request): Promise<string | null> {
      const current = await this.session(request);
      return current?.authorized ? current.userId : null;
    },
    async identity(request: Request) {
      const current = await this.session(request);
      if (!current?.authorized) return null;
      const requestedMemberId = request.headers.get("X-Ya-Plouf-Member");
      const member = current.members.find(candidate => candidate.id === requestedMemberId) ?? current.members[0];
      return {
        id: member?.id ?? current.userId,
        userId: current.userId,
        name: member ? `${member.firstName} ${member.lastName}` : current.name,
        email: current.email,
        emailVerified: current.emailVerified,
        preview: current.preview,
        role: current.role,
        members: current.members,
      };
    },
  };
}
