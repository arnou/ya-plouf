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
