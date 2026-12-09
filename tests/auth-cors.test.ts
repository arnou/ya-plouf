import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/http.ts";
import type { safetySheets } from "../packages/application/safety-sheets.ts";

const identity = {
  id: "member-1",
  userId: "user-1",
  name: "Test Membre",
  email: "test@example.test",
  emailVerified: true,
  role: "member",
  members: [{ id: "member-1", firstName: "Test", lastName: "Membre" }],
};

function apiForOrigin(origin: string) {
  return createApi(
    {} as ReturnType<typeof safetySheets>,
    async () => null,
    origin,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    {
      authenticate: async () => "user-1",
      session: async () => ({ authenticated: true, authorized: true, userId: "user-1", name: "Test Membre", email: "test@example.test", emailVerified: true, role: "member", members: identity.members }),
      identity: async () => identity,
    },
    async () => Response.json({ authenticated: true }),
    { google: true, magicLink: true, bootstrap: false },
  );
}

test("les routes Better Auth exposent CORS au frontend de preview", async () => {
  const origin = "https://pr-45.ya-plouf.pages.dev";
  const api = apiForOrigin(origin);
  const response = await api.request("/api/auth/sign-in/social", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "google" }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(response.headers.get("Access-Control-Allow-Credentials"), "true");

  const preflight = await api.request("/api/auth/sign-in/social", {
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

test("les modifications avec cookie Better Auth refusent une origine tierce", async () => {
  const origin = "https://pr-45.ya-plouf.pages.dev";
  const api = apiForOrigin(origin);
  const denied = await api.request("/api/auth/sign-out", {
    method: "POST",
    headers: { Cookie: "ya-plouf.session_token=valid-session", Origin: "https://evil.example" },
  });
  assert.equal(denied.status, 403);

  const allowed = await api.request("/api/auth/sign-out", {
    method: "POST",
    headers: { Cookie: "ya-plouf.session_token=valid-session", Origin: origin },
  });
  assert.equal(allowed.status, 200);
});

test("un compte adhérent ne peut pas modifier le référentiel réservé aux administrateurs", async () => {
  const api = apiForOrigin("https://pr-45.ya-plouf.pages.dev");
  const response = await api.request("/api/members", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "ya-plouf.session_token=valid-session" },
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 403);
});

test("un compte adhérent ne peut pas modifier le formulaire d’une sortie", async () => {
  const api = apiForOrigin("https://pr-45.ya-plouf.pages.dev");
  const response = await api.request("/api/sorties/00000000-0000-0000-0000-000000000001/formulaire", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: "ya-plouf.session_token=valid-session" },
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 403);
});
