import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { expect, type APIRequestContext } from "@playwright/test";
import { Client } from "pg";
import { databaseUrl } from "./helpers";

const WEB = path.join(__dirname, "..");

/**
 * A second copy of the app with an empty database of its own, for tests that change something for
 * everyone (pausing sign-ups) and would break the tests beside them.
 */
export async function withOwnApp(
  request: APIRequestContext,
  port: number,
  run: (own: { url: string; database: string; db: Client }) => Promise<void>,
) {
  const name = `connect_own_${randomUUID().slice(0, 8)}`;
  const url = new URL(databaseUrl());
  const base = new Client({ connectionString: databaseUrl() });
  await base.connect();
  await base.query(`CREATE DATABASE ${name}`);
  url.pathname = `/${name}`;
  const database = url.toString();
  const app = `http://localhost:${port}`;
  const env = {
    ...process.env,
    DATABASE_URL: database,
    APP_URL: app,
    EMAIL_TRANSPORT: "outbox",
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
    COLLAB_URL: "",
    COLLAB_SECRET: "",
  };
  const db = new Client({ connectionString: database });
  let web: ChildProcess | undefined;
  try {
    execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: WEB, env, stdio: "pipe" });
    await db.connect();
    web = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "--port", String(port)],
      { cwd: WEB, env, stdio: "ignore" },
    );
    await expect
      .poll(async () => (await request.get(`${app}/api/health`).catch(() => null))?.status(), {
        timeout: 30_000,
      })
      .toBe(200);
    await run({ url: app, database, db });
  } finally {
    web?.kill();
    await db.end().catch(() => undefined);
    await base.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await base.end();
  }
}
