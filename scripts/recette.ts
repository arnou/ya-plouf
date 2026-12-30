import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

export const callback = "http://localhost:4317/api/auth/callback/google";

export function googleWebCredentials(input: unknown) {
  const web = (input as { web?: Record<string, unknown> })?.web;
  if (!web || !Array.isArray(web.redirect_uris) || !web.redirect_uris.includes(callback)
    || typeof web.client_id !== "string" || !web.client_id.endsWith(".apps.googleusercontent.com")
    || typeof web.client_secret !== "string" || !web.client_secret
    || !/^[\w.-]+$/.test(web.client_id) || !/^[\w.-]+$/.test(web.client_secret)) {
    throw new Error("Client OAuth Web ou callback de recette invalide.");
  }
  return { GOOGLE_CLIENT_ID: web.client_id, GOOGLE_CLIENT_SECRET: web.client_secret };
}

export function initializeRecette(directory: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  chmodSync(directory, 0o700);
  const file = resolve(directory, "local.env");
  if (!existsSync(file)) {
    writeFileSync(file, `SAFETY_SIGNING_KEY=${randomBytes(32).toString("hex")}\nBETTER_AUTH_SECRET=${randomBytes(32).toString("hex")}\n`, { flag: "wx", mode: 0o600 });
  }
  chmodSync(file, 0o600);
  return file;
}

export function recetteEnvironment(values: NodeJS.ProcessEnv, directory: string, inherited: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  for (const key of ["SAFETY_SIGNING_KEY", "BETTER_AUTH_SECRET"]) {
    if (!values[key] || values[key].length < 32) throw new Error(`Configuration de recette invalide : ${key}`);
  }
  if (Boolean(values.GOOGLE_CLIENT_ID) !== Boolean(values.GOOGLE_CLIENT_SECRET)) throw new Error("Identifiants Google incomplets.");
  const env: NodeJS.ProcessEnv = {};
  for (const key of ["PATH", "TMPDIR", "TEMP", "TMP", "SSL_CERT_FILE", "SSL_CERT_DIR", "NODE_EXTRA_CA_CERTS", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "no_proxy"]) {
    if (inherited[key]) env[key] = inherited[key];
  }
  return {
    ...env,
    HOST: "127.0.0.1", PORT: "4317", NODE_ENV: "production",
    DATABASE_PATH: resolve(directory, "ya-plouf-recette.sqlite"),
    SAFETY_SIGNING_KEY: values.SAFETY_SIGNING_KEY, BETTER_AUTH_SECRET: values.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: "http://localhost:4317", WEB_ORIGIN: "http://localhost:4317",
    GOOGLE_CLIENT_ID: values.GOOGLE_CLIENT_ID ?? "", GOOGLE_CLIENT_SECRET: values.GOOGLE_CLIENT_SECRET ?? "",
    PREVIEW_AUTH_MODE: "false", BOOTSTRAP_ADMIN_TOKEN: "", VITE_API_BASE_URL: "",
  };
}

async function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = spawn(command, args, { env, stdio: "inherit" });
  const interrupt = () => child.kill("SIGINT");
  const terminate = () => child.kill("SIGTERM");
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", terminate);
  try {
    await new Promise<void>((done, fail) => {
      child.once("error", fail);
      child.once("exit", code => code === 0 ? done() : fail(new Error("Commande de recette interrompue ou en échec.")));
    });
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", terminate);
  }
}

async function main() {
  const directory = resolve(".recette");
  const file = initializeRecette(directory);
  const command = process.argv[2];
  if (command === "init") { console.log("Configuration privée de recette initialisée."); return; }
  if (command === "google") {
    if (!process.argv[3]) throw new Error("Chemin du JSON Google requis.");
    const credentials = googleWebCredentials(JSON.parse(readFileSync(resolve(process.argv[3]), "utf8")));
    const existing = parseEnv(readFileSync(file, "utf8"));
    const values = { SAFETY_SIGNING_KEY: existing.SAFETY_SIGNING_KEY, BETTER_AUTH_SECRET: existing.BETTER_AUTH_SECRET, ...credentials };
    writeFileSync(file, Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join(""), { mode: 0o600 });
    chmodSync(file, 0o600);
    console.log("Client Google importé dans la configuration privée de recette.");
    return;
  }
  const env = recetteEnvironment(parseEnv(readFileSync(file, "utf8")), directory);
  if (command === "build") return run("npm", ["run", "build"], env);
  if (command === "start") return run(process.execPath, ["--experimental-strip-types", "apps/api/node.ts"], env);
  if (command === "check") {
    const base = "http://localhost:4317";
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
    const methods = await (await fetch(`${base}/api/auth/methods`)).json();
    assert.deepEqual(methods, { google: Boolean(env.GOOGLE_CLIENT_ID), magicLink: false, bootstrap: false, preview: false });
    assert.equal((await fetch(`${base}/api/session`)).status, 401);
    assert.equal((await fetch(base)).status, 200);
    console.log("Recette accessible ; Google configuré ; session anonyme refusée ; aperçu et bootstrap désactivés.");
    return;
  }
  throw new Error("Commande attendue : init, google, build, start ou check.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => { console.error("Échec de la commande de recette. Vérifier la commande, la configuration et le callback."); process.exitCode = 1; });
}
