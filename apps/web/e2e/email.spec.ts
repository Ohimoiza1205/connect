import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:net";
import path from "node:path";
import { expect } from "@playwright/test";
import { Client } from "pg";
import { seal } from "../src/server/seal";
import { databaseUrl } from "./helpers";
import { test } from "./test";

// Email when the mail server misbehaves (D-048). Runs its own copy of the app with its own empty
// database, so it can break email without touching the other tests.
const APP_PORT = 3190;
const SMTP_PORT = 3191;
const WEB = path.join(__dirname, "..");
const SECRET = randomBytes(32).toString("base64");
const JOBS = randomBytes(32).toString("base64");
const app = `http://localhost:${APP_PORT}`;

test.describe.configure({ mode: "serial", timeout: 90_000 });

/** A mail server small enough to misbehave on purpose: who the address is decides the answer. */
function mailServer(delivered: string[], mode: { quota: boolean; sender: boolean }): Server {
  return createServer((socket) => {
    let to = "";
    let inData = false;
    let buffer = "";
    const say = (line: string) => socket.write(`${line}\r\n`);
    socket.on("error", () => undefined);
    say("220 test");
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      for (;;) {
        const end = buffer.indexOf("\r\n");
        if (end < 0) return;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (inData) {
          if (line !== ".") continue;
          inData = false;
          delivered.push(to);
          say("250 2.0.0 ok");
        } else if (/^MAIL/i.test(line) && mode.sender) {
          say("550 5.7.60 not allowed to send as this sender");
        } else if (/^RCPT/i.test(line)) {
          to = /<(.+?)>/.exec(line)?.[1] ?? "";
          if (mode.quota) say("550 5.4.5 Daily user sending limit exceeded");
          else if (to.startsWith("gone")) say(`550 5.1.1 <${to}> no such user`);
          else if (to.startsWith("busy")) say("451 4.2.1 try later");
          else say("250 ok");
        } else if (/^DATA/i.test(line)) {
          inData = true;
          say("354 go on");
        } else if (/^QUIT/i.test(line)) {
          say("221 bye");
          socket.end();
        } else say("250 ok");
      }
    });
  });
}

const listen = (s: Server) =>
  new Promise<void>((done) => s.listen(SMTP_PORT, "127.0.0.1", () => done()));

test("email is kept, retried and never sent twice when the mail server fails", async ({
  page,
  request,
}) => {
  test.skip(test.info().project.name === "phone", "nothing here depends on the screen");
  const name = `connect_email_${randomUUID().slice(0, 8)}`;
  const url = new URL(databaseUrl());
  const base = new Client({ connectionString: databaseUrl() });
  await base.connect();
  await base.query(`CREATE DATABASE ${name}`);
  url.pathname = `/${name}`;
  const env = {
    ...process.env,
    DATABASE_URL: url.toString(),
    BETTER_AUTH_SECRET: SECRET,
    JOBS_SECRET: JOBS,
    APP_URL: app,
    EMAIL_TRANSPORT: "smtp",
    SMTP_URL: `smtp://127.0.0.1:${SMTP_PORT}`,
    EMAIL_DAILY_LIMIT: "20",
    LIVEKIT_URL: "",
    LIVEKIT_API_KEY: "",
    LIVEKIT_API_SECRET: "",
    COLLAB_URL: "",
    COLLAB_SECRET: "",
  };
  let web: ChildProcess | undefined;
  let logs = "";
  const db = new Client({ connectionString: url.toString() });
  const delivered: string[] = [];
  const mode = { quota: false, sender: false };
  const smtp = mailServer(delivered, mode);
  try {
    execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: WEB, env, stdio: "pipe" });
    await db.connect();
    web = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "--port", String(APP_PORT)],
      { cwd: WEB, env, stdio: "pipe" },
    );
    web.stdout?.on("data", (d: Buffer) => (logs += d.toString()));
    web.stderr?.on("data", (d: Buffer) => (logs += d.toString()));
    await expect
      .poll(async () => (await request.get(`${app}/api/health`).catch(() => null))?.status(), {
        timeout: 30_000,
      })
      .toBe(200);

    const tick = async () => {
      const res = await request.post(`${app}/api/jobs/tick`, {
        headers: { authorization: `Bearer ${JOBS}` },
      });
      return (await res.json()) as { email: { sent: number; failed: number; waiting: number } };
    };
    const queue = async (to: string, expiresMin = 60, kind = "notification") => {
      const email = { to, subject: "Hello", text: "Private words", html: "<p>Private words</p>" };
      await db.query(
        `INSERT INTO email_job (id, kind, payload, "toHash", "nextAt", "expiresAt", "createdAt")
         VALUES ($1, $4, $2, 'x', now() AT TIME ZONE 'UTC' - interval '1 second',
           now() AT TIME ZONE 'UTC' + $3 * interval '1 minute', now() AT TIME ZONE 'UTC')`,
        [
          `${to}:${randomUUID()}`,
          seal(JSON.stringify(email), SECRET, "email-outbox"),
          expiresMin,
          kind,
        ],
      );
    };
    const dueNow = () =>
      db.query(
        `UPDATE email_job SET "nextAt" = now() AT TIME ZONE 'UTC' - interval '1 second' WHERE state = 'queued'`,
      );
    const row = async (to: string) =>
      (
        await db.query<{ state: string; payload: string | null; error: string | null }>(
          "SELECT state, payload, error FROM email_job WHERE id LIKE $1",
          [`${to}:%`],
        )
      ).rows[0]!;

    // Nothing answers: everything is kept, except what is too late to be useful.
    for (const to of ["ok@example.com", "gone@example.com", "busy@example.com"]) await queue(to);
    await queue("late@example.com", -1);
    expect((await tick()).email).toEqual({ sent: 0, failed: 1, waiting: 3 });
    expect(await row("late@example.com")).toEqual({
      state: "failed",
      payload: null,
      error: "too late",
    });
    // Someone asks for a code meanwhile: they are not told whether the address has an account, and
    // Admin's health check learns that codes do not go out.
    for (const email of ["one@example.com", "two@example.com"]) {
      const asked = await request.post(`${app}/api/auth/email-otp/send-verification-otp`, {
        data: { email, type: "sign-in" },
        headers: { origin: app },
      });
      expect(asked.ok()).toBe(true);
    }
    await expect
      .poll(async () => {
        const r = await db.query(
          "SELECT count(*)::int AS n FROM email_job WHERE kind = 'sign_in_code' AND state = 'failed'",
        );
        return (r.rows[0] as { n: number }).n;
      })
      .toBe(2);
    const ready = (await (await request.get(`${app}/api/health/ready`)).json()) as {
      services: Record<string, string>;
    };
    expect(ready.services.email).toBe("down");

    // The mail server is back. Two runs at once still send each email once.
    await listen(smtp);
    await dueNow();
    await Promise.all([tick(), tick()]);
    expect(delivered).toEqual(["ok@example.com"]);
    expect(await row("ok@example.com")).toEqual({ state: "sent", payload: null, error: null });
    expect(await row("gone@example.com")).toEqual({
      state: "refused",
      payload: null,
      error: "EENVELOPE 550 5.1.1",
    });
    expect(await row("busy@example.com")).toMatchObject({ state: "queued" });

    // One mistyped address does not mean that email is broken.
    await db.query("DELETE FROM email_job WHERE kind = 'sign_in_code'");
    await queue("gone.too@example.com");
    await tick();
    await expect
      .poll(
        async () => {
          const res = await request.get(`${app}/api/health/ready`);
          return ((await res.json()) as { services: Record<string, string> }).services.email;
        },
        { timeout: 10_000 },
      )
      .toBe("ok");

    // Refusing our own sender keeps the email: it is a setting that can be put right.
    mode.sender = true;
    await queue("kept@example.com");
    await tick();
    expect(await row("kept@example.com")).toMatchObject({ state: "queued" });
    mode.sender = false;

    // The provider's daily limit looks like a bad address, and is not.
    mode.quota = true;
    await queue("quota@example.com");
    await tick();
    expect(await row("quota@example.com")).toMatchObject({
      state: "queued",
      error: "EENVELOPE 550 5.4.5",
    });
    mode.quota = false;

    // Our own daily limit of 20: other email stops at 16, and codes still go out.
    for (let i = 0; i < 20; i++) await queue(`many${i}@example.com`);
    await tick();
    const before = delivered.length;
    expect(before).toBeGreaterThan(1);
    expect(before).toBeLessThanOrEqual(16);
    await dueNow();
    await tick();
    expect(delivered.length).toBe(before);
    // A parent's approval does not wait behind them.
    await queue("parent@example.com", 60, "guardian");
    await dueNow();
    await tick();
    expect(delivered.slice(before)).toEqual(["parent@example.com"]);
    await request.post(`${app}/api/auth/email-otp/send-verification-otp`, {
      data: { email: "three@example.com", type: "sign-in" },
      headers: { origin: app },
    });
    await expect.poll(() => delivered.at(-1)).toBe("three@example.com");

    // A page that fails says so, gives a code, and is counted for Admin without the address.
    await db.query('ALTER TABLE "guardian_request" RENAME TO "guardian_request_gone"');
    const broken = await page.goto(`${app}/guardian/${"a".repeat(43)}`);
    expect(broken?.status()).toBe(500);
    await expect(page.getByRole("heading", { name: "This page did not load" })).toBeVisible();
    await expect(page.getByText("tell us this code")).toBeVisible();
    await db.query('ALTER TABLE "guardian_request_gone" RENAME TO "guardian_request"');
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "This page did not load" })).toHaveCount(0);
    await expect
      .poll(async () => {
        const r = await db.query("SELECT route, name, count FROM error_count");
        return r.rows as unknown[];
      })
      .toEqual([
        { route: expect.stringContaining("/guardian/[token]"), name: expect.any(String), count: 1 },
      ]);
    expect(logs).not.toContain("a".repeat(43));

    expect(new Set(delivered).size).toBe(delivered.length);
    // Neither the logs nor the database say who was written to or what.
    expect(logs).not.toContain("example.com");
    expect(logs).not.toContain("Private words");
    const stored = await db.query("SELECT kind, payload, error FROM email_job");
    expect(JSON.stringify(stored.rows)).not.toContain("Private words");
  } finally {
    web?.kill();
    smtp.close();
    await db.end().catch(() => undefined);
    await base.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await base.end();
  }
});
