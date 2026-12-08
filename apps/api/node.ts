import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { randomUUID } from "node:crypto";
import { createApi } from "./http.ts";
import { members } from "../../packages/application/members.ts";
import { commissions } from "../../packages/application/commissions.ts";
import { outings } from "../../packages/application/outings.ts";
import { safetySheets } from "../../packages/application/safety-sheets.ts";
import { registrations } from "../../packages/application/registrations.ts";
import { settings } from "../../packages/application/settings.ts";
import { migrateSqliteDatabase, openSqliteDatabase, sqliteDatabasePath } from "../../packages/persistence-sqlite/database.ts";
import { sqliteCommissionStore } from "../../packages/persistence-sqlite/commission-store.ts";
import { sqliteMemberStore } from "../../packages/persistence-sqlite/member-store.ts";
import { sqliteOutingStore } from "../../packages/persistence-sqlite/outing-store.ts";
import { sqliteRegistrationStore } from "../../packages/persistence-sqlite/registration-store.ts";
import { sqliteSafetyStore } from "../../packages/persistence-sqlite/safety-store.ts";
import { sqliteSessionAuth } from "../../packages/persistence-sqlite/session-auth.ts";
import { sqliteSettingsStore } from "../../packages/persistence-sqlite/settings-store.ts";

const { SAFETY_SIGNING_KEY } = process.env;
if (!SAFETY_SIGNING_KEY || SAFETY_SIGNING_KEY.length < 32) {
  throw new Error("SAFETY_SIGNING_KEY (32 caractères minimum) est requise.");
}

const database = openSqliteDatabase(sqliteDatabasePath(process.env.DATABASE_PATH));
await migrateSqliteDatabase(database, new URL("../../migrations/sqlite/", import.meta.url));
const digest = async (data: unknown) => {
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", SAFETY_SIGNING_KEY).update(JSON.stringify(data)).digest("hex");
};
const service = safetySheets({ store: sqliteSafetyStore(database), now: () => new Date().toISOString(), id: randomUUID, digest });
const registrationService = registrations(sqliteRegistrationStore(database), randomUUID);
const settingsService = settings(sqliteSettingsStore(database));
const memberService = members(sqliteMemberStore(database), () => new Date().toISOString(), randomUUID);
const commissionService = commissions(sqliteCommissionStore(database), () => new Date().toISOString(), randomUUID);
const outingService = outings(sqliteOutingStore(database), randomUUID, "00000000-0000-0000-0000-000000000001");
const sessionAuth = sqliteSessionAuth(database);

const api = createApi(service, sessionAuth.authenticate, undefined, memberService, commissionService, outingService, registrationService, settingsService, sessionAuth);

api.get("/", serveStatic({ path: "./apps/web/dist/index.html" }));
api.get("/commissions", serveStatic({ path: "./apps/web/dist/index.html" }));
api.get("/sorties", serveStatic({ path: "./apps/web/dist/index.html" }));
api.get("/inscriptions/*", serveStatic({ path: "./apps/web/dist/index.html" }));
api.get("/parametres", serveStatic({ path: "./apps/web/dist/index.html" }));
api.get("/securite", serveStatic({ path: "./apps/web/dist/index.html" }));
api.get("/assets/*", serveStatic({ root: "./apps/web/dist" }));
api.get("/icones/*", serveStatic({ root: "./apps/web/dist" }));
api.get("/logo.png", serveStatic({ root: "./apps/web/dist" }));

serve({
  fetch: api.fetch,
  hostname: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 3000),
});
