import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createBetterAuth } from "../apps/api/better-auth.ts";
import { migrateSqliteDatabase } from "../packages/persistence-sqlite/database.ts";

test("Better Auth initialise ses routes sur SQLite et délègue le lien magique au port e-mail", async () => {
  const database = new DatabaseSync(":memory:");
  const delivered: Array<{ to: string; subject: string; text: string }> = [];
  try {
    await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
    const auth = createBetterAuth({
      database,
      secret: "local-test-secret-with-enough-length-123456",
      baseURL: "http://localhost:3000",
      webOrigin: "http://localhost:5173",
      emailSender: { async send(message) { delivered.push(message); } },
    });
    const health = await auth.handler(new Request("http://localhost:3000/api/auth/ok"));
    assert.equal(health.status, 200);

    const response = await auth.handler(new Request("http://localhost:3000/api/auth/sign-in/magic-link", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:5173" },
      body: JSON.stringify({ email: "camille@example.test", callbackURL: "http://localhost:5173" }),
    }));
    assert.equal(response.status, 200);
    assert.equal(delivered[0]?.to, "camille@example.test");
    assert.match(delivered[0]?.text ?? "", /localhost:3000\/api\/auth\/magic-link\/verify/);
  } finally { database.close(); }
});
