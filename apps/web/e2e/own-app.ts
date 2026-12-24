import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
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
  run: (own: {
    url: string;
    database: string;
    db: Client;
    stop: () => Promise<void>;
    start: (secret?: string) => Promise<void>;
    /** From now on `start` starts what counts as another version of the app. */
    nextVersion: () => void;
  }) => Promise<void>,
  { boards = false, extra = {} }: { boards?: boolean; extra?: Record<string, string> } = {},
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
    COLLAB_URL: boards ? `ws://localhost:${port + 1000}` : "",
    COLLAB_SECRET: boards ? randomBytes(32).toString("base64") : "",
    ...extra,
  };
  let folder = WEB;
  let collab: ChildProcess | undefined;
  const db = new Client({ connectionString: database });
  let web: ChildProcess | undefined;
  const stop = async () => {
    if (collab) {
      const saved = new Promise((done) => collab?.once("exit", done));
      collab.kill();
      await saved;
      collab = undefined;
    }
    const running = web;
    web = undefined;
    if (!running || running.exitCode !== null) return;
    const gone = new Promise((done) => running.once("exit", done));
    running.kill();
    // Browsers open a connection ahead of time and say nothing on it, and the server waits a minute
    // for the first word. Caddy, in front of the real one, never does that.
    const enough = setTimeout(() => running.kill("SIGKILL"), 3000);
    await gone;
    clearTimeout(enough);
  };
  const start = async (secret = env.BETTER_AUTH_SECRET) => {
    if (boards) {
      collab = spawn(
        process.execPath,
        ["--experimental-strip-types", "--no-warnings", "src/main.ts"],
        {
          cwd: path.join(WEB, "../collab"),
          env: { ...env, COLLAB_PORT: String(port + 1000) },
          stdio: "ignore",
        },
      );
    }
    web = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "--port", String(port)],
      { cwd: folder, env: { ...env, BETTER_AUTH_SECRET: secret }, stdio: "ignore" },
    );
    await expect
      .poll(async () => (await request.get(`${app}/api/health`).catch(() => null))?.status(), {
        timeout: 30_000,
      })
      .toBe(200);
  };
  // Pages tell versions apart by the build id alone, so a copy with another one is an update.
  const nextVersion = () => {
    folder = mkdtempSync(path.join(WEB, ".next-version-"));
    for (const name of ["package.json", "next.config.ts", "public", "src", ".env.local"]) {
      if (existsSync(path.join(WEB, name))) {
        symlinkSync(path.join(WEB, name), path.join(folder, name));
      }
    }
    symlinkSync(path.join(WEB, ".outbox"), path.join(folder, ".outbox"));
    cpSync(path.join(WEB, ".next"), path.join(folder, ".next"), {
      recursive: true,
      filter: (from) => !/\.next\/(cache|dev|trace)/.test(from),
    });
    const old = readFileSync(path.join(WEB, ".next", "BUILD_ID"), "utf8");
    writeFileSync(path.join(folder, ".next", "BUILD_ID"), `${old.slice(0, -4)}next`);
  };
  // Two tests with one port would each be talking to the other's app.
  if (await request.get(`${app}/api/health`).catch(() => null)) {
    throw new Error(`Port ${port} is in use. Give each test that starts its own app its own port.`);
  }
  try {
    execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: WEB, env, stdio: "pipe" });
    await db.connect();
    await start();
    await run({ url: app, database, db, stop, start, nextVersion });
  } finally {
    await stop();
    if (folder !== WEB) rmSync(folder, { recursive: true, force: true });
    await db.end().catch(() => undefined);
    // The others are left by a test of deploy/restore.sh.
    for (const end of ["", "_loading", "_restored", "_old", "_undone"]) {
      await base.query(`DROP DATABASE IF EXISTS ${name}${end} WITH (FORCE)`);
    }
    await base.end();
  }
}
