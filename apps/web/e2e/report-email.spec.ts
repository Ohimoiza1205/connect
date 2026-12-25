import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect } from "@playwright/test";
import { databaseUrl, latestEmail, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// D-052: a report must not wait until someone happens to open Admin.
databaseUrl(); // loads .env.local for local runs
test.skip(!process.env.JOBS_SECRET, "needs JOBS_SECRET");
test.describe.configure({ timeout: 60_000 });

const OUTBOX = path.join(__dirname, "..", ".outbox", "emails.jsonl");

test("the owner hears about a new report, urgent ones apart, and never who or what", async ({
  request,
}) => {
  test.skip(test.info().project.name === "phone", "an email does not depend on the screen");
  await withOwnApp(request, 3189, async ({ url, db }) => {
    const owner = testEmail("report-owner");
    await db.query(
      `INSERT INTO staff_member (id, email, name, role, "totpSealed") VALUES ($1, $2, 'Olu Owner', 'owner', 'none')`,
      [randomUUID(), owner],
    );
    const person = async (name: string, minor: boolean) => {
      const id = randomUUID();
      await db.query(
        `INSERT INTO "user" (id, name, email, "emailVerified", status, "isMinor", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, true, 'active', $4, now(), now())`,
        [id, name, `${id}@example.com`, minor],
      );
      return id;
    };
    const [adult, child, mean] = await Promise.all([
      person("Ana Adult", false),
      person("Kit Child", true),
      person("Mel Mean", false),
    ]);
    const report = (from: string) =>
      db.query(
        `INSERT INTO user_report (id, "reporterId", "targetId", reason, details, status, "createdAt")
         VALUES ($1, $2, $3, 'harassment', 'Secret details', 'open', now() AT TIME ZONE 'UTC')`,
        [randomUUID(), from, mean],
      );
    const check = async () => {
      await db.query(`DELETE FROM reminder_sent WHERE key LIKE 'alerts:%'`);
      const tick = await request.post(`${url}/api/jobs/tick`, {
        headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
      });
      expect(tick.ok()).toBe(true);
    };
    const received = async (subject: string) =>
      (await readFile(OUTBOX, "utf8"))
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { to: string; subject: string })
        .filter((m) => m.to === owner && m.subject === subject).length;

    await report(adult);
    await check();
    const plain = await latestEmail(owner, /^Connect: a new report$/);
    expect(plain.text).toContain("/admin/reports");
    expect(plain.text).not.toMatch(/Mel|Ana|Secret|harassment/);

    // One a child sent comes at once, although an email about a report went out just now.
    await report(child);
    await check();
    const first = await latestEmail(owner, /^Connect: a report to read first$/);
    expect(first.text).not.toMatch(/Mel|Kit|Secret|harassment/);

    // More reports, more checks: no flood of email.
    await report(adult);
    await report(child);
    await check();
    await check();
    expect(await received("Connect: a new report")).toBe(1);
    expect(await received("Connect: a report to read first")).toBe(1);
    // The one that had to wait is sent when its hour is over.
    await db.query(`DELETE FROM rate_bucket WHERE key LIKE 'report-email:%'`);
    await check();
    await expect.poll(() => received("Connect: a report to read first")).toBe(2);
  });
});
