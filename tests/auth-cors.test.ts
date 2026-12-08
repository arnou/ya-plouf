import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/http.ts";
import type { safetySheets } from "../packages/application/safety-sheets.ts";

test("les routes d’authentification exposent CORS au frontend de preview", async () => {
  const origin = "https://pr-45.ya-plouf.pages.dev";
  const api = createApi(
    {} as ReturnType<typeof safetySheets>,
    async () => null,
    origin,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    {
      authenticate: async () => null,
      identity: async () => null,
      login: async () => false,
      logout: async () => undefined,
    },
  );

  const response = await api.request("/api/auth/bootstrap", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(response.headers.get("Access-Control-Allow-Credentials"), "true");

  const preflight = await api.request("/api/auth/bootstrap", {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(preflight.headers.get("Access-Control-Allow-Credentials"), "true");
});

test("les sessions de preview utilisent un cookie compatible avec les requêtes inter-sites", async () => {
  const origin = "https://pr-45.ya-plouf.pages.dev";
  const api = createApi(
    {} as ReturnType<typeof safetySheets>,
    async () => null,
    origin,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    {
      authenticate: async () => "member-1",
      identity: async () => ({ id: "member-1", name: "Test Membre" }),
      login: async () => true,
      logout: async () => undefined,
    },
  );

  const login = await api.request("https://ya-plouf-api-pr-45.example.workers.dev/api/auth/login", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "membre@example.test" }),
  });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get("Set-Cookie") ?? "";
  assert.match(setCookie, /SameSite=None/);
  assert.match(setCookie, /; Secure/);
  assert.match(setCookie, /HttpOnly/);

  const denied = await api.request("/api/auth/logout", {
    method: "POST",
    headers: { Cookie: "ya_plouf_session=valid-session", Origin: "https://evil.example" },
  });
  assert.equal(denied.status, 403);

  const allowed = await api.request("/api/auth/logout", {
    method: "POST",
    headers: { Cookie: "ya_plouf_session=valid-session", Origin: origin },
  });
  assert.equal(allowed.status, 200);
});
