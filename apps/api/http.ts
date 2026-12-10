import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { SafetyError } from "../../packages/application/safety-sheets.ts";
import type { safetySheets } from "../../packages/application/safety-sheets.ts";
import { MemberError } from "../../packages/application/members.ts";
import type { MemberService } from "../../packages/application/members.ts";
import { CommissionError } from "../../packages/application/commissions.ts";
import type { CommissionService } from "../../packages/application/commissions.ts";
import { OutingError } from "../../packages/application/outings.ts";
import type { OutingService } from "../../packages/application/outings.ts";
import type { RegistrationService } from "../../packages/application/registrations.ts";
import type { SettingsService } from "../../packages/application/settings.ts";
import { settingsSchema } from "../../packages/contracts/settings.ts";
import { commissionInputSchema, commissionMemberInputSchema } from "../../packages/contracts/commission.ts";
import { outingInputSchema } from "../../packages/contracts/outing.ts";
import { memberInputSchema, memberUpdateSchema } from "../../packages/contracts/member.ts";
import { mutationSchema, uuid } from "../../packages/contracts/safety-sheet.ts";
import type { MemberAccountStore } from "../../packages/application/member-accounts.ts";

type Auth = (token: string) => Promise<string | null>;
type SessionAuth = {
  authenticate(request: Request): Promise<string | null>;
  session(request: Request): Promise<{ authenticated: true; authorized: boolean; userId: string; name: string; email: string; emailVerified: boolean; role: string; members: Array<{ id: string; firstName: string; lastName: string }> } | null>;
  identity(request: Request): Promise<{ id: string; userId: string; name: string; email: string; emailVerified: boolean; role: string; members: Array<{ id: string; firstName: string; lastName: string }> } | null>;
};

type AuthMethods = { google: boolean; magicLink: boolean; bootstrap: boolean; preview?: boolean };
type AuthHandler = (request: Request) => Promise<Response>;
type BootstrapAdmin = (input: { memberId: string; email: string; id: string; now: string }) => Promise<{ userId: string } | null>;

export function createApi(
  service: ReturnType<typeof safetySheets>, authenticate: Auth, webOrigin?: string, memberService?: MemberService, commissionService?: CommissionService, outingService?: OutingService, registrationService?: RegistrationService, settingsService?: SettingsService, sessionAuth?: SessionAuth, authHandler?: AuthHandler, authMethods: AuthMethods = { google: false, magicLink: false, bootstrap: false }, bootstrapAdmin?: BootstrapAdmin, bootstrapAdminToken?: string, memberAccountStore?: MemberAccountStore, previewMode = false,
) {
  const api = new Hono<{ Variables: { actorId: string } }>();
  const root = "/api/sorties/:outingId/feuille-securite";
  if (webOrigin) {
    api.use("/api/*", cors({
      origin: webOrigin,
      credentials: true,
      allowHeaders: ["Authorization", "Content-Type", "Idempotency-Key", "X-Ya-Plouf-Member"],
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    }));
    api.use("/api/*", async (c, next) => {
      const unsafeMethod = ["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method);
      const hasAuthCookie = c.req.header("Cookie")?.split(";").some(value => /^(?:__Secure-)?ya-plouf\./.test(value.trim())) ?? false;
      if (unsafeMethod && hasAuthCookie && c.req.header("Origin") !== webOrigin) {
        return c.json({ error: "invalid_origin" }, 403);
      }
      return next();
    });
  }

  api.get("/api/health", c => c.json({ status: "ok" }));
  api.get("/api/auth/methods", c => c.json({ ...authMethods, preview: previewMode, bootstrap: Boolean(bootstrapAdmin && bootstrapAdminToken) }));
  if (previewMode) {
    api.post("/api/auth/preview-login", c => {
      const secure = new URL(c.req.url).protocol === "https:";
      c.header("Set-Cookie", `ya-plouf.preview_session=enabled; HttpOnly; Path=/; SameSite=None; Max-Age=28800${secure ? "; Secure" : ""}`);
      return c.json({ authenticated: true });
    });
    api.post("/api/auth/preview-logout", c => {
      const secure = new URL(c.req.url).protocol === "https:";
      c.header("Set-Cookie", `ya-plouf.preview_session=; HttpOnly; Path=/; SameSite=None; Max-Age=0${secure ? "; Secure" : ""}`);
      return c.json({ authenticated: false });
    });
  }
  api.get("/api/session", async c => {
    if (!sessionAuth) return c.json({ error: "not_available" }, 503);
    const session = await sessionAuth.session(c.req.raw);
    if (!session) return c.json({ error: "unauthenticated" }, 401);
    return c.json(session);
  });
  api.post("/api/auth/bootstrap-admin", bodyLimit({ maxSize: 16_384, onError: c => c.json({ error: "invalid_request" }, 413) }), async c => {
    if (!bootstrapAdmin || !bootstrapAdminToken || !memberService) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth?.session(c.req.raw);
    if (!identity || !identity.emailVerified) return c.json({ error: "verified_account_required" }, 401);
    const body = await c.req.json().catch(() => null) as { setupToken?: unknown; memberId?: unknown; member?: unknown } | null;
    if (typeof body?.setupToken !== "string" || !(await secureEqual(body.setupToken, bootstrapAdminToken))) return c.json({ error: "unauthenticated" }, 401);
    const existingMembers = await memberService.list(false);
    let memberId = typeof body.memberId === "string" ? body.memberId : "";
    if (existingMembers.length === 0) {
      const input = memberInputSchema.safeParse(body.member);
      if (!input.success || input.data.email?.toLowerCase() !== identity.email.toLowerCase()) return c.json({ error: "invalid_request" }, 400);
      memberId = (await memberService.create(input.data)).id;
    }
    const member = existingMembers.find(value => value.id === memberId) ?? (existingMembers.length === 0 ? await memberService.get(memberId).catch(() => null) : null);
    if (!member || member.email?.toLowerCase() !== identity.email.toLowerCase()) return c.json({ error: "invalid_request" }, 400);
    const created = await bootstrapAdmin({ memberId, email: identity.email, id: identity.userId, now: new Date().toISOString() });
    if (!created) return c.json({ error: "bootstrap_unavailable" }, 409);
    return c.json({ initialized: true, userId: created.userId }, 201);
  });
  api.post("/api/auth/bootstrap-options", bodyLimit({ maxSize: 2_048, onError: c => c.json({ error: "invalid_request" }, 413) }), async c => {
    if (!memberService || !bootstrapAdminToken || !sessionAuth) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth.session(c.req.raw);
    const body = await c.req.json().catch(() => null) as { setupToken?: unknown } | null;
    if (!identity?.emailVerified || typeof body?.setupToken !== "string" || !(await secureEqual(body.setupToken, bootstrapAdminToken))) return c.json({ error: "unauthenticated" }, 401);
    if (await memberService.list(false).then(members => members.length === 0)) return c.json({ members: [] });
    const members = await memberService.list(false);
    return c.json({ members: members.filter(member => member.email?.toLowerCase() === identity.email.toLowerCase()).map(({ id, firstName, lastName }) => ({ id, firstName, lastName })) });
  });
  api.post("/api/auth/redeem-invitation", bodyLimit({ maxSize: 4_096, onError: c => c.json({ error: "invalid_request" }, 413) }), async c => {
    if (!sessionAuth) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth.session(c.req.raw);
    if (!identity || !identity.emailVerified) return c.json({ error: "verified_account_required" }, 401);
    const body = await c.req.json().catch(() => null) as { token?: unknown } | null;
    if (typeof body?.token !== "string" || body.token.length < 32 || body.token.length > 256) return c.json({ error: "invalid_invitation" }, 400);
    if (!memberAccountStore) return c.json({ error: "not_available" }, 503);
    const tokenDigest = await digestToken(body.token);
    const member = await memberAccountStore?.redeemInvitation({ tokenDigest, userId: identity.userId, email: identity.email, now: new Date().toISOString() });
    return member ? c.json({ linked: true, member }, 200) : c.json({ error: "invitation_invalid_or_expired" }, 409);
  });
  api.post("/api/admin/invitations", bodyLimit({ maxSize: 4_096, onError: c => c.json({ error: "invalid_request" }, 413) }), async c => {
    if (!sessionAuth || !memberAccountStore) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth.identity(c.req.raw);
    if (!identity) return c.json({ error: "unauthenticated" }, 401);
    if (identity.role !== "admin") return c.json({ error: "forbidden" }, 403);
    const body = await c.req.json().catch(() => null) as { memberId?: unknown } | null;
    const memberId = uuid.safeParse(body?.memberId);
    if (!memberId.success) return c.json({ error: "invalid_request" }, 400);
    const member = await memberService?.get(memberId.data);
    if (!member?.email || member.status !== "active") return c.json({ error: "member_unavailable" }, 404);
    const token = `${crypto.randomUUID().replaceAll("-", "")}${crypto.randomUUID().replaceAll("-", "")}`;
    const now = new Date();
    const created = await memberAccountStore.createInvitation({
      tokenDigest: await digestToken(token), memberId: member.id, email: member.email,
      createdBy: identity.userId, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    });
    if (!created) return c.json({ error: "member_already_linked_or_unavailable" }, 409);
    return c.json({ token, memberId: member.id, email: member.email, expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString() }, 201);
  });
  if (authHandler) api.all("/api/auth/*", c => authHandler(c.req.raw));
  api.get("/api/settings/icon", async c => {
    if (!settingsService) return c.json({ appIconData: null });
    return c.json({ appIconData: (await settingsService.get()).appIconData });
  });

  api.use("/api/members", async (c, next) => {
    c.header("Cache-Control", "no-store");
    return next();
  });
  api.use("/api/members", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });
  api.use("/api/members/*", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });

  api.use("/api/settings", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });
  api.get("/api/settings", async c => {
    if (!settingsService) return c.json({ error: "not_available" }, 503);
    return c.json(await settingsService.get());
  });
  api.patch("/api/settings", bodyLimit({ maxSize: 8_000_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!settingsService) return c.json({ error: "not_available" }, 503);
    const input = settingsSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await settingsService.save(input.data));
  });
  api.use("/api/members/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    return next();
  });

  api.get("/api/members", async c => {
    if (!memberService) return c.json({ error: "not_available" }, 503);
    const includeArchived = c.req.query("includeArchived") === "true";
    const query = c.req.query("q");
    if (query && query.trim().length > 100) return c.json({ error: "invalid_request" }, 400);
    return c.json(await memberService.list(includeArchived, query));
  });

  api.post("/api/members", bodyLimit({ maxSize: 8_000_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!memberService) return c.json({ error: "not_available" }, 503);
    const input = memberInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await memberService.create(input.data), 201);
  });

  api.get("/api/members/:memberId", async c => {
    if (!memberService) return c.json({ error: "not_available" }, 503);
    const memberId = uuid.safeParse(c.req.param("memberId"));
    if (!memberId.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await memberService.get(memberId.data));
  });

  api.patch("/api/members/:memberId", bodyLimit({ maxSize: 8_000_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!memberService) return c.json({ error: "not_available" }, 503);
    const memberId = uuid.safeParse(c.req.param("memberId"));
    const input = memberUpdateSchema.safeParse(await c.req.json().catch(() => null));
    if (!memberId.success || !input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await memberService.update(memberId.data, input.data));
  });

  api.post("/api/members/:memberId/caci/validate", async c => {
    if (!memberService || !sessionAuth) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth.identity(c.req.raw);
    if (!identity) return c.json({ error: "unauthenticated" }, 401);
    const memberId = uuid.safeParse(c.req.param("memberId"));
    if (!memberId.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await memberService.validateCaci(memberId.data, identity.name));
  });

  for (const [path, action] of [["archive", "archive"], ["restore", "restore"]] as const) {
    api.post(`/api/members/:memberId/${path}`, async c => {
      if (!memberService) return c.json({ error: "not_available" }, 503);
      const memberId = uuid.safeParse(c.req.param("memberId"));
      if (!memberId.success) return c.json({ error: "invalid_request" }, 400);
      return c.json(await memberService[action](memberId.data));
    });
  }

  api.use("/api/commissions", async (c, next) => {
    c.header("Cache-Control", "no-store");
    return next();
  });
  api.use("/api/commissions/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    return next();
  });
  api.use("/api/commissions", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });
  api.use("/api/commissions/*", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });

  api.use("/api/sorties", async (c, next) => { c.header("Cache-Control", "no-store"); return next(); });
  api.use("/api/sorties/*", async (c, next) => { c.header("Cache-Control", "no-store"); return next(); });
  api.use("/api/sorties", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });
  api.use("/api/sorties/*", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    if (["POST", "PATCH", "DELETE"].includes(c.req.method) && (await sessionAuth.session(c.req.raw))?.role !== "admin") return c.json({ error: "forbidden" }, 403);
    return next();
  });
  api.get("/api/sorties", async c => {
    if (!outingService) return c.json({ error: "not_available" }, 503);
    return c.json(await outingService.list());
  });
  api.post("/api/sorties", bodyLimit({ maxSize: 64_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!outingService) return c.json({ error: "not_available" }, 503);
    const input = outingInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await outingService.create(input.data), 201);
  });
  api.get("/api/sorties/:outingId", async c => {
    if (!outingService) return c.json({ error: "not_available" }, 503);
    const outingId = uuid.safeParse(c.req.param("outingId"));
    if (!outingId.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await outingService.get(outingId.data));
  });
  api.patch("/api/sorties/:outingId", bodyLimit({ maxSize: 64_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!outingService) return c.json({ error: "not_available" }, 503);
    const outingId = uuid.safeParse(c.req.param("outingId"));
    const input = outingInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!outingId.success || !input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await outingService.update(outingId.data, input.data));
  });
  api.delete("/api/sorties/:outingId", async c => {
    if (!outingService) return c.json({ error: "not_available" }, 503);
    const outingId = uuid.safeParse(c.req.param("outingId"));
    if (!outingId.success) return c.json({ error: "invalid_request" }, 400);
    await outingService.remove(outingId.data);
    return c.body(null, 204);
  });

  api.get("/api/sorties/:outingId/formulaire", async c => {
    if (!registrationService) return c.json({ error: "not_available" }, 503);
    const outingId = uuid.safeParse(c.req.param("outingId"));
    if (!outingId.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await registrationService.form(outingId.data));
  });
  api.patch("/api/sorties/:outingId/formulaire", bodyLimit({ maxSize: 64_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!registrationService) return c.json({ error: "not_available" }, 503);
    const outingId = uuid.safeParse(c.req.param("outingId"));
    const form = await c.req.json().catch(() => null);
    if (!outingId.success || !form || typeof form !== "object") return c.json({ error: "invalid_request" }, 400);
    return c.json(await registrationService.saveForm(outingId.data, form));
  });

  api.use("/api/inscriptions/*", async (c, next) => {
    if (!sessionAuth || !(await sessionAuth.authenticate(c.req.raw))) return c.json({ error: "unauthenticated" }, 401);
    return next();
  });
  api.get("/api/inscriptions/:token", async c => {
    if (!registrationService || !sessionAuth) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth.identity(c.req.raw);
    if (!identity) return c.json({ error: "unauthenticated" }, 401);
    const token = c.req.param("token");
    const outing = await outingService?.getByRegistrationToken?.(token);
    if (!outing) return c.json({ error: "not_found" }, 404);
    const appSettings = await settingsService?.get();
    return c.json({ outing, form: await registrationService.form(outing.id), registrations: await registrationService.list(outing.id), memberId: identity.id, wetsuitSizes: appSettings?.wetsuitSizes ?? [] });
  });
  api.post("/api/inscriptions/:token", bodyLimit({ maxSize: 16_384, onError: c => c.json({ error: "invalid_request" }, 413) }), async c => {
    if (!registrationService || !sessionAuth) return c.json({ error: "not_available" }, 503);
    const identity = await sessionAuth.identity(c.req.raw);
    const token = c.req.param("token");
    const outing = await outingService?.getByRegistrationToken?.(token);
    if (!identity || !outing) return c.json({ error: "not_found" }, 404);
    const body = await c.req.json().catch(() => null) as { answers?: unknown } | null;
    if (!body || !body.answers || typeof body.answers !== "object" || Array.isArray(body.answers)) return c.json({ error: "invalid_request" }, 400);
    const answers = body.answers as Record<string, unknown>;
    if (Object.values(answers).some(value => typeof value !== "string") || (typeof answers.comment === "string" && answers.comment.length > 2_000)) return c.json({ error: "invalid_request" }, 400);
    return c.json(await registrationService.register(outing.id, identity.id, answers as Record<string, string>), 201);
  });

  api.get("/api/commissions", async c => {
    if (!commissionService) return c.json({ error: "not_available" }, 503);
    return c.json(await commissionService.list());
  });

  api.post("/api/commissions", bodyLimit({ maxSize: 64_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!commissionService) return c.json({ error: "not_available" }, 503);
    const input = commissionInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await commissionService.create(input.data), 201);
  });

  api.get("/api/commissions/:commissionId", async c => {
    if (!commissionService) return c.json({ error: "not_available" }, 503);
    const commissionId = uuid.safeParse(c.req.param("commissionId"));
    if (!commissionId.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await commissionService.get(commissionId.data));
  });

  api.patch("/api/commissions/:commissionId", bodyLimit({ maxSize: 64_000, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!commissionService) return c.json({ error: "not_available" }, 503);
    const commissionId = uuid.safeParse(c.req.param("commissionId"));
    const input = commissionInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!commissionId.success || !input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await commissionService.update(commissionId.data, input.data));
  });

  api.post("/api/commissions/:commissionId/members", bodyLimit({ maxSize: 16_384, onError: c => c.json({ error: "payload_too_large" }, 413) }), async c => {
    if (!commissionService) return c.json({ error: "not_available" }, 503);
    const commissionId = uuid.safeParse(c.req.param("commissionId"));
    const input = commissionMemberInputSchema.safeParse(await c.req.json().catch(() => null));
    if (!commissionId.success || !input.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await commissionService.addMember(commissionId.data, input.data.memberId, input.data.role), 201);
  });

  api.delete("/api/commissions/:commissionId/members/:memberId", async c => {
    if (!commissionService) return c.json({ error: "not_available" }, 503);
    const commissionId = uuid.safeParse(c.req.param("commissionId"));
    const memberId = uuid.safeParse(c.req.param("memberId"));
    if (!commissionId.success || !memberId.success) return c.json({ error: "invalid_request" }, 400);
    await commissionService.removeMember(commissionId.data, memberId.data);
    return c.body(null, 204);
  });

  api.use("/api/sorties/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    const authorization = c.req.header("Authorization");
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const actorId = token ? await authenticate(token) : null;
    if (!actorId) return c.json({ error: "unauthenticated" }, 401);
    c.set("actorId", actorId);
    return next();
  });

  api.get(root, async c => {
    const outingId = uuid.safeParse(c.req.param("outingId"));
    if (!outingId.success) return c.json({ error: "invalid_request" }, 400);
    return c.json(await service.view(outingId.data, c.get("actorId")));
  });

  api.get(`${root}/adherents`, async c => {
    const outingId = uuid.safeParse(c.req.param("outingId"));
    const name = c.req.query("nom")?.trim();
    if (!outingId.success || !name || name.length < 2 || name.length > 100) {
      return c.json({ error: "invalid_request" }, 400);
    }
    return c.json(await service.search(outingId.data, c.get("actorId"), name));
  });

  api.post(root, bodyLimit({ maxSize: 16_384, onError: c => c.json({ error: "invalid_request" }, 413) }), async c => {
    const outingId = uuid.safeParse(c.req.param("outingId"));
    const key = uuid.safeParse(c.req.header("Idempotency-Key"));
    if (!outingId.success || !key.success) return c.json({ error: "invalid_request" }, 400);
    const command = mutationSchema.safeParse(await c.req.json().catch(() => null));
    if (!command.success) return c.json({ error: "invalid_request" }, 400);
    const { action, token } = command.data;
    return c.json(await service.mutate(outingId.data, c.get("actorId"), key.data, token, action), action.kind === "initialize" ? 201 : 200);
  });

  api.onError((error, c) => {
    if (error instanceof SafetyError || error instanceof MemberError || error instanceof CommissionError || error instanceof OutingError) {
      const status = error.code === "not_found" ? 404
        : error.code === "forbidden" ? 403 : error.code === "locked" ? 423
          : error.code === "invalid_member" || error.code === "invalid_commission" ? 400
          : error.code === "member_not_found" ? 404 : 409;
      return c.json({ error: error.code }, status);
    }
    console.error("Échec interne de l’API");
    return c.json({ error: "internal_error" }, 500);
  });

  return api;
}

async function secureEqual(left: string, right: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [leftHash, rightHash] = await Promise.all([left, right].map(value => crypto.subtle.digest("SHA-256", encoder.encode(value))));
  const leftBytes = new Uint8Array(leftHash);
  const rightBytes = new Uint8Array(rightHash);
  let difference = 0;
  for (let index = 0; index < leftBytes.length; index += 1) difference |= leftBytes[index]! ^ rightBytes[index]!;
  return difference === 0;
}

async function digestToken(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
