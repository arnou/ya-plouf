import { createApi } from "./http.ts";
import { createBetterAuth } from "./better-auth.ts";
import { betterAuthSession } from "./better-auth-session.ts";
import { members } from "../../packages/application/members.ts";
import { commissions } from "../../packages/application/commissions.ts";
import { outings } from "../../packages/application/outings.ts";
import { registrations } from "../../packages/application/registrations.ts";
import { safetySheets } from "../../packages/application/safety-sheets.ts";
import { settings } from "../../packages/application/settings.ts";
import { d1CommissionStore } from "../../packages/persistence-d1/commission-store.ts";
import type { D1Database } from "../../packages/persistence-d1/database.ts";
import { d1MemberStore } from "../../packages/persistence-d1/member-store.ts";
import { d1MemberAccountStore } from "../../packages/persistence-d1/member-account-store.ts";
import { d1OutingStore } from "../../packages/persistence-d1/outing-store.ts";
import { d1RegistrationStore } from "../../packages/persistence-d1/registration-store.ts";
import { d1SafetyStore } from "../../packages/persistence-d1/safety-store.ts";
import { d1SessionAuth } from "../../packages/persistence-d1/session-auth.ts";
import { d1SettingsStore } from "../../packages/persistence-d1/settings-store.ts";

type Env = {
  DB: D1Database;
  SAFETY_SIGNING_KEY: string;
  WEB_ORIGIN: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  BOOTSTRAP_ADMIN_TOKEN?: string;
  PREVIEW_AUTH_MODE?: string;
};

async function digest(signingKey: string, data: unknown): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(signingKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(JSON.stringify(data)));
  return [...new Uint8Array(signature)].map(value => value.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.SAFETY_SIGNING_KEY || env.SAFETY_SIGNING_KEY.length < 32) return new Response("SAFETY_SIGNING_KEY is not configured", { status: 500 });
    const safetyAuth = d1SessionAuth(env.DB);
    const auth = createBetterAuth({
      database: env.DB as never,
      secret: env.BETTER_AUTH_SECRET ?? await digest(env.SAFETY_SIGNING_KEY, "ya-plouf:better-auth:v1"),
      baseURL: env.BETTER_AUTH_URL ?? new URL(request.url).origin,
      webOrigin: env.WEB_ORIGIN,
      googleClientId: env.GOOGLE_CLIENT_ID,
      googleClientSecret: env.GOOGLE_CLIENT_SECRET,
    });
    const service = safetySheets({ store: d1SafetyStore(env.DB), now: () => new Date().toISOString(), id: () => crypto.randomUUID(), digest: data => digest(env.SAFETY_SIGNING_KEY, data) });
    const memberAccountStore = d1MemberAccountStore(env.DB);
    const api = createApi(service, safetyAuth.authenticate, env.WEB_ORIGIN, members(d1MemberStore(env.DB), () => new Date().toISOString(), () => crypto.randomUUID()),
      commissions(d1CommissionStore(env.DB), () => new Date().toISOString(), () => crypto.randomUUID()),
      outings(d1OutingStore(env.DB), () => crypto.randomUUID(), "00000000-0000-0000-0000-000000000001"),
      registrations(d1RegistrationStore(env.DB), () => crypto.randomUUID()), settings(d1SettingsStore(env.DB)),
      betterAuthSession(auth, memberAccountStore, env.PREVIEW_AUTH_MODE === "true"), request => auth.handler(request),
      { google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), magicLink: false, bootstrap: Boolean(env.BOOTSTRAP_ADMIN_TOKEN) },
      async input => {
        const result = await memberAccountStore.bootstrapAdmin(input);
        return result ? { userId: result.userId } : null;
      }, env.BOOTSTRAP_ADMIN_TOKEN, memberAccountStore, env.PREVIEW_AUTH_MODE === "true");
    return api.fetch(request, env);
  },
};
