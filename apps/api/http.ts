import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { SafetyError } from "../../packages/application/safety-sheets.ts";
import type { safetySheets } from "../../packages/application/safety-sheets.ts";
import { MemberError } from "../../packages/application/members.ts";
import type { MemberService } from "../../packages/application/members.ts";
import { CommissionError } from "../../packages/application/commissions.ts";
import type { CommissionService } from "../../packages/application/commissions.ts";
import { commissionInputSchema, commissionMemberInputSchema } from "../../packages/contracts/commission.ts";
import { memberInputSchema, memberUpdateSchema } from "../../packages/contracts/member.ts";
import { mutationSchema, uuid } from "../../packages/contracts/safety-sheet.ts";

type Auth = (token: string) => Promise<string | null>;

export function createApi(
  service: ReturnType<typeof safetySheets>, authenticate: Auth, webOrigin?: string, memberService?: MemberService, commissionService?: CommissionService,
) {
  const api = new Hono<{ Variables: { actorId: string } }>();
  const root = "/api/sorties/:outingId/feuille-securite";

  api.get("/api/health", c => c.json({ status: "ok" }));
  if (webOrigin) {
    api.use("/api/*", cors({
      origin: webOrigin,
      allowHeaders: ["Authorization", "Content-Type", "Idempotency-Key"],
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    }));
  }

  api.use("/api/members", async (c, next) => {
    c.header("Cache-Control", "no-store");
    return next();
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
    if (error instanceof SafetyError || error instanceof MemberError || error instanceof CommissionError) {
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
