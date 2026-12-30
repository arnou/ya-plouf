import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { callback, googleWebCredentials, initializeRecette, recetteEnvironment } from "../scripts/recette.ts";

test("la recette isole la base, les secrets et les méthodes d'authentification", () => {
  const env = recetteEnvironment({ SAFETY_SIGNING_KEY: "a".repeat(64), BETTER_AUTH_SECRET: "b".repeat(64) }, "/tmp/recette", {
    DATABASE_PATH: "/production.sqlite", PREVIEW_AUTH_MODE: "true", GOOGLE_CLIENT_SECRET: "production", SMTP_PASSWORD: "production", NODE_OPTIONS: "--inspect", PATH: "/bin",
  });
  assert.equal(env.DATABASE_PATH, "/tmp/recette/ya-plouf-recette.sqlite");
  assert.equal(env.PREVIEW_AUTH_MODE, "false");
  assert.equal(env.BOOTSTRAP_ADMIN_TOKEN, "");
  assert.equal(env.GOOGLE_CLIENT_SECRET, "");
  assert.equal(env.SMTP_PASSWORD, undefined);
  assert.equal(env.NODE_OPTIONS, undefined);
  assert.equal(env.WEB_ORIGIN, "http://localhost:4317");
  assert.equal(env.HOST, "127.0.0.1");
});

test("l'initialisation conserve les secrets et restreint les permissions", () => {
  const directory = mkdtempSync(join(tmpdir(), "recette-"));
  try {
    const file = initializeRecette(directory);
    const content = readFileSync(file, "utf8");
    initializeRecette(directory);
    assert.equal(readFileSync(file, "utf8"), content);
    assert.equal(statSync(directory).mode & 0o777, 0o700);
    assert.equal(statSync(file).mode & 0o777, 0o600);
  } finally { rmSync(directory, { recursive: true }); }
});

test("l'import Google exige un client Web et le callback exact", () => {
  const web = { client_id: "fictional.apps.googleusercontent.com", client_secret: "fictional-secret", redirect_uris: [callback] };
  assert.equal(googleWebCredentials({ web }).GOOGLE_CLIENT_ID, web.client_id);
  assert.throws(() => googleWebCredentials({ installed: web }));
  assert.throws(() => googleWebCredentials({ web: { ...web, redirect_uris: [`${callback}/`] } }));
  assert.throws(() => googleWebCredentials({ web: { ...web, client_secret: "secret\nPREVIEW_AUTH_MODE=true" } }));
});

test("la recette refuse les secrets insuffisants et les identifiants incomplets", () => {
  assert.throws(() => recetteEnvironment({}, "/tmp/recette"));
  assert.throws(() => recetteEnvironment({ SAFETY_SIGNING_KEY: "a".repeat(64), BETTER_AUTH_SECRET: "b".repeat(64), GOOGLE_CLIENT_ID: "fictional.apps.googleusercontent.com" }, "/tmp/recette"));
});
