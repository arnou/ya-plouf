import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { connect, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test, { type TestContext } from "node:test";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { createBetterAuth } from "../apps/api/better-auth.ts";
import { betterAuthSession } from "../apps/api/better-auth-session.ts";
import { createApi } from "../apps/api/http.ts";
import type { safetySheets } from "../packages/application/safety-sheets.ts";
import type { MemberService } from "../packages/application/members.ts";
import { migrateSqliteDatabase } from "../packages/persistence-sqlite/database.ts";
import { sqliteMemberAccountStore } from "../packages/persistence-sqlite/member-account-store.ts";

async function listen(t: TestContext, handler: (request: Request) => Response | Promise<Response>) {
  const server = serve({ fetch: handler, hostname: "127.0.0.1", port: 0 });
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    if ("closeAllConnections" in server) server.closeAllConnections();
  }));
  if (!server.listening) await once(server, "listening");
  const port = (server.address() as AddressInfo).port;
  return { port, baseURL: `http://127.0.0.1:${port}` };
}

async function rawRequest(port: number, target: string, host = "localhost") {
  const socket = connect({ host: "127.0.0.1", port });
  socket.setTimeout(3_000, () => socket.destroy(new Error("HTTP response timeout")));
  let response = "";
  socket.setEncoding("utf8");
  socket.on("data", chunk => { response += chunk; });
  socket.on("connect", () => socket.end(`GET ${target} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`));
  await once(socket, "close");
  return response;
}

test("Better Auth conserve les cookies et les droits à travers Hono et le serveur Node", async t => {
  const database = new DatabaseSync(":memory:");
  t.after(() => database.close());
  await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
  const delivered: string[] = [];
  let handler = async (_request: Request): Promise<Response> => new Response(null, { status: 503 });
  const { baseURL } = await listen(t, request => handler(request));
  const webOrigin = "http://localhost:5173";
  const memberAccounts = sqliteMemberAccountStore(database);
  const buildApp = () => {
    const auth = createBetterAuth({
      database, secret: "local-test-secret-with-enough-length-123456", baseURL, webOrigin,
      emailSender: { async send(message) { delivered.push(message.text); } },
    });
    return createApi(
      {} as ReturnType<typeof safetySheets>, async () => null, webOrigin,
      { async list() { return []; } } as unknown as MemberService,
      undefined, undefined, undefined, betterAuthSession(auth, memberAccounts),
      request => auth.handler(request), { google: false, magicLink: true, bootstrap: false },
    );
  };
  let api = buildApp();
  handler = async request => api.fetch(request);
  const send = (path: string, init?: RequestInit) => fetch(`${baseURL}${path}`, {
    ...init, signal: AbortSignal.timeout(5_000), redirect: "manual",
  });

  assert.equal((await send("/api/session")).status, 401);
  assert.equal((await send("/api/auth/ok")).status, 200);
  const preflight = await send("/api/auth/sign-in/magic-link", {
    method: "OPTIONS", headers: { Origin: webOrigin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), webOrigin);
  assert.equal(preflight.headers.get("Access-Control-Allow-Credentials"), "true");
  const signIn = await send("/api/auth/sign-in/magic-link", {
    method: "POST", headers: { Origin: webOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "camille@example.test", callbackURL: webOrigin }),
  });
  assert.equal(signIn.status, 200);
  assert.equal(delivered.length, 1);
  const verifyURL = delivered[0]!.match(/http:\/\/[^\s]+/)?.[0];
  assert.ok(verifyURL);
  const verified = await fetch(verifyURL, { redirect: "manual", signal: AbortSignal.timeout(5_000) });
  assert.equal(verified.status, 302);
  assert.equal(verified.headers.get("Location"), new URL(webOrigin).href);
  const cookies = verified.headers.getSetCookie();
  const sessionCookie = cookies.find(cookie => cookie.startsWith("ya-plouf.session_token="));
  assert.ok(sessionCookie);
  assert.match(sessionCookie, /HttpOnly/i);
  assert.match(sessionCookie, /SameSite=Lax/i);
  const cookie = sessionCookie.split(";")[0]!;
  const session = await send("/api/session", { headers: { Cookie: cookie } });
  const identity = await session.json() as { userId: string; email: string; authorized: boolean };
  assert.equal(session.status, 200);
  assert.equal(identity.email, "camille@example.test");
  assert.equal(identity.authorized, false);
  assert.equal((await send("/api/members", { headers: { Cookie: cookie } })).status, 401);

  database.prepare("UPDATE app_user SET role = 'admin' WHERE id = ?").run(identity.userId);
  api = buildApp();
  const restored = await send("/api/session", { headers: { Cookie: cookie } });
  assert.equal((await restored.json() as { authorized: boolean }).authorized, true);
  const members = await send("/api/members?q=Camille", { headers: { Cookie: cookie } });
  assert.equal(members.status, 200);
  assert.deepEqual(await members.json(), []);
  assert.equal(members.headers.get("Cache-Control"), "no-store");
  const denied = await send("/api/auth/sign-out", {
    method: "POST", headers: { Cookie: cookie, Origin: "https://evil.example" },
  });
  assert.equal(denied.status, 403);
  assert.equal((await send("/api/session", { headers: { Cookie: cookie } })).status, 200);
  const signedOut = await send("/api/auth/sign-out", {
    method: "POST", headers: { Cookie: cookie, Origin: webOrigin, "Content-Type": "application/json" }, body: "{}",
  });
  assert.equal(signedOut.status, 200);
  assert.equal((await send("/api/session", { headers: { Cookie: cookie } })).status, 401);
  const oversized = await send("/api/auth/bootstrap-admin", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ padding: "x".repeat(16_384) }),
  });
  assert.equal(oversized.status, 413);
});

test("le serveur Node rejette les chemins ambigus sans interrompre les requêtes suivantes", async t => {
  const app = new Hono();
  app.get("*", c => c.json({ path: c.req.path }));
  const { port, baseURL } = await listen(t, request => app.fetch(request));
  for (const [target, host] of [["/public/%2e%2e/private", "localhost"], ["/public\\private", "localhost"], ["/public", "x/private#"]]) {
    assert.match(await rawRequest(port, target!, host!), /^HTTP\/1\.1 400\b/);
  }
  const healthy = await fetch(`${baseURL}/api/health`, { signal: AbortSignal.timeout(5_000) });
  assert.equal(healthy.status, 200);
  assert.deepEqual(await healthy.json(), { path: "/api/health" });
});

test("serveStatic respecte GET, HEAD et la racine explicite sur une connexion HTTP", async t => {
  const root = await mkdtemp(join(tmpdir(), "ya-plouf-static-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "index.html"), "<!doctype html><p>Ya-plouf test</p>");
  const app = new Hono();
  app.get("/", serveStatic({ path: join(root, "index.html") }));
  app.get("/assets/*", serveStatic({ root, rewriteRequestPath: path => path.replace(/^\/assets/, "") }));
  const { baseURL } = await listen(t, request => app.fetch(request));
  const get = await fetch(`${baseURL}/`);
  assert.equal(get.status, 200);
  const body = await get.text();
  const head = await fetch(`${baseURL}/`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("Content-Type"), get.headers.get("Content-Type"));
  assert.equal(Number(head.headers.get("Content-Length")), Buffer.byteLength(body));
  assert.equal((await fetch(`${baseURL}/assets/index.html`)).status, 200);
  assert.equal((await fetch(`${baseURL}/assets/missing.html`)).status, 404);
  assert.equal((await fetch(`${baseURL}/`, { method: "POST" })).status, 404);
});

test("HEAD annule le flux GET et les erreurs applicatives restent génériques", async t => {
  let cancelled = false;
  const app = createApi({} as ReturnType<typeof safetySheets>, async () => null);
  app.get("/stream", () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode("test")); },
    cancel() { cancelled = true; },
  })));
  app.get("/failure", () => { throw new Error("private-test-detail"); });
  const { baseURL } = await listen(t, request => app.fetch(request));
  const head = await fetch(`${baseURL}/stream`, { method: "HEAD", signal: AbortSignal.timeout(5_000) });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(cancelled, true);
  const failure = await fetch(`${baseURL}/failure`);
  assert.equal(failure.status, 500);
  assert.deepEqual(await failure.json(), { error: "internal_error" });
});
