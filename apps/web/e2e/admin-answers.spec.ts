import { createHmac, randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { Client } from "pg";
import { joinFromInvite, openAct, ownerInvitePath } from "./admin-helpers";
import { databaseUrl, latestEmail, randomIp, testEmail } from "./helpers";
import { test } from "./test";

// D-058: Admin answers the questions its owner really has, and says what every button did.
test.describe.configure({ timeout: 120_000 });

async function sql<T>(query: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return (await client.query(query, params)).rows as T[];
  } finally {
    await client.end();
  }
}

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
});

test("what did I do on that day: only that day, in my time zone, and all of it to download", async ({
  browser,
}) => {
  const page = await (
    await browser.newContext({
      timezoneId: "America/Chicago",
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    })
  ).newPage();
  const email = testEmail("diary");
  await joinFromInvite(page, await ownerInvitePath(email), "Dee Diary");
  const [me] = await sql<{ id: string }>(`SELECT id FROM staff_member WHERE email = $1`, [email]);
  const mark = randomUUID().slice(0, 8);
  const add = (at: string, action: string, reason: string) =>
    sql(
      `INSERT INTO audit_event (id, action, "actorKind", "actorId", reason, "createdAt")
       VALUES ($1, $2, 'staff', $3, $4, $5)`,
      [randomUUID(), action, me!.id, `${reason} ${mark}`, at],
    );
  // 15 December in Chicago begins at 06:00 UTC.
  await add("2025-12-15T05:59:00", "admin_ended_meeting", "The day before");
  await add("2025-12-15T06:01:00", "admin_ended_meeting", "Just after midnight");
  await add("2025-12-16T05:58:00", "admin_ended_meeting", "Just before midnight");
  await add("2025-12-15T18:00:00", "admin_viewed_people", "Only looked");
  await page.goto("/admin/audit");
  await page.getByLabel("Day", { exact: true }).fill("2025-12-15");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.getByRole("heading", { name: "Monday 15 December 2025" })).toBeVisible();
  await expect(page.getByText(`Just after midnight ${mark}`)).toBeVisible();
  await expect(page.getByText(`Just before midnight ${mark}`)).toBeVisible();
  await expect(page.getByText(`The day before ${mark}`)).toHaveCount(0);
  await expect(page.getByText(`Only looked ${mark}`)).toHaveCount(0);
  await expect(
    page.getByRole("listitem").filter({ hasText: `Just after midnight ${mark}` }),
  ).toContainText("00:01");

  const link = page.getByRole("link", { name: /as CSV$/ });
  const csv = await (await page.request.get((await link.getAttribute("href"))!)).text();
  expect(csv).toContain(`Just after midnight ${mark}`);
  expect(csv).not.toContain(`The day before ${mark}`);

  await page.getByLabel(/only looked at/).check();
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.getByText(`Only looked ${mark}`)).toBeVisible();
  await page.getByLabel("Day", { exact: true }).fill("2024-02-03");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.getByText(/^Nothing was recorded on that day/)).toBeVisible();
  // Clearing the filter clears the fields too, or the next search would still have it.
  await page.getByRole("link", { name: "Clear" }).click();
  await expect(page.getByLabel("Day", { exact: true })).toHaveValue("");
  await expect(page.getByLabel(/only looked at/)).not.toBeChecked();
  // Rubbish is ignored: a day that does not exist, a time out of range, a broken cookie.
  await page
    .context()
    .addCookies([
      { name: "connect_admin_zone", value: "%25E0", domain: "localhost", path: "/admin" },
    ]);
  for (const bad of ["day=2026-02-31", "day=2026-13-45", "from=-271821-04-20", "page=1e999"]) {
    const res = await page.goto(`/admin/audit?${bad}`);
    expect(res?.status(), bad).toBe(200);
    await expect(page.getByLabel("Day", { exact: true })).toHaveValue("");
  }
});

test("a download of the log is not cut off", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "a file does not depend on the screen");
  await joinFromInvite(page, await ownerInvitePath(testEmail("csv")), "Cas Csv");
  const target = `csv-${randomUUID()}`;
  // Many at the same moment: the pages of the download must not skip or repeat any.
  await sql(
    `INSERT INTO audit_event (id, action, "actorKind", "targetId", "createdAt")
     SELECT gen_random_uuid(), 'file_rejected', 'system', $1, now() - (i / 3000) * interval '1 hour'
     FROM generate_series(1, 12001) i`,
    [target],
  );
  await page.goto(`/admin/audit?target=${target}`);
  await expect(page.getByRole("link", { name: "Download all 12,001 as CSV" })).toBeVisible();
  const lines = (await (await page.request.get(`/admin/audit/export?target=${target}`)).text())
    .trim()
    .split("\r\n");
  expect(lines).toHaveLength(12_002);
  await sql(`DELETE FROM audit_event WHERE "targetId" = $1`, [target]);
});

test("a wrong code keeps the reason, a deletion is announced and can be stopped", async ({
  page,
}) => {
  const auth = await joinFromInvite(page, await ownerInvitePath(testEmail("del")), "Del Owner");
  const id = `ans-${randomUUID()}`;
  const email = `${id}@example.com`;
  await sql(
    `INSERT INTO "user" (id, name, email, "emailVerified", status, "createdAt", "updatedAt")
     VALUES ($1, 'Sam Leaves', $2, true, 'active', now(), now())`,
    [id, email],
  );
  const hash = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(`email:${email}`)
    .digest("hex");
  await sql(
    `INSERT INTO email_job (id, kind, state, "toHash", error, "expiresAt", "finishedAt", "createdAt")
     VALUES ($1, 'sign_in_code', 'failed', $3, 'EAUTH 535 5.7.8', now(), now(), now()),
            ($2, 'meeting_invite', 'sent', $3, null, now(), now(), now())`,
    [randomUUID(), randomUUID(), hash],
  );
  await page.goto(`/admin/users/${id}`);
  // "My code never arrives", answered. What other emails are about is not said.
  const emails = page.getByRole("region", { name: "Last emails to them" });
  await expect(emails.getByRole("row").filter({ hasText: "Sign-in code" })).toContainText(
    "The mail account refused Connect's password",
  );
  await expect(emails.getByRole("row").filter({ hasText: "Other email" })).toContainText(
    "Accepted by the mail server",
  );

  const started = Date.now();
  await openAct(page, "Delete the account");
  await page.locator("#reason-delete").fill("Asked by email");
  await page.locator("#totp-delete").fill("000000");
  await page.getByRole("button", { name: "Delete in 30 days" }).click();
  await expect(page.getByText(/authenticator code did not work/)).toBeVisible();
  await expect(page.locator("#reason-delete")).toHaveValue("Asked by email");
  await expect(page.locator("#totp-delete")).toHaveValue("");
  await page.locator("#totp-delete").fill(await auth.code());
  await page.getByRole("button", { name: "Delete in 30 days" }).click();
  await expect(page.getByRole("status", { name: "Result" })).toContainText("deleted in 30 days");
  await expect(page.getByText(/^This account will be erased on/)).toBeVisible();
  const mail = await latestEmail(email, /will be deleted$/, started);
  expect(mail.text).toContain("download your data");
  expect(mail.text).not.toContain("Asked by email");

  // News about a pause must not replace the news about the deletion while both are waiting.
  await openAct(page, "Pause the account");
  await page.locator("#reason-suspend").fill("Checking who asked");
  await page.getByRole("button", { name: "Pause account" }).click();
  const paused = await latestEmail(email, /account is paused$/, started);
  expect(paused.text).toContain("It will still be deleted on");
  const topics = await sql<{ topic: string }>(
    `SELECT DISTINCT split_part(topic, ':', 2) AS topic FROM email_job
     WHERE "toHash" = $1 AND kind = 'account_notice' ORDER BY 1`,
    [hash],
  );
  expect(topics.map((t) => t.topic)).toEqual(["deletion", "pause"]);

  await openAct(page, "Stop the deletion");
  await page.locator("#reason-keep").fill("They changed their mind");
  await page.getByRole("button", { name: "Keep the account" }).click();
  await expect(page.getByText(/^This account will be erased on/)).toHaveCount(0);
  await page.goto("/admin/users/nobody-with-this-id");
  await expect(page.getByRole("heading", { name: "This is not here" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Look for a person" })).toBeVisible();
});

test("a press before the page has finished loading still counts", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("slow")), "Slo Owner");
  const id = `slow-${randomUUID()}`;
  await sql(
    `INSERT INTO "user" (id, name, email, "emailVerified", status, "createdAt", "updatedAt")
     VALUES ($1, 'Sue Slow', $2, true, 'active', now(), now())`,
    [id, `${id}@example.com`],
  );
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto(`/admin/users/${id}`, { waitUntil: "commit" });
  await openAct(page, "Pause the account");
  await page.locator("#reason-suspend").fill("Abuse in a call");
  await page.getByRole("button", { name: "Pause account" }).click();
  await expect(page.getByRole("status", { name: "Result" })).toContainText("Account paused", {
    timeout: 20_000,
  });
  // Elsewhere and back: that is not the moment to say it again.
  await page.unrouteAll({ behavior: "wait" });
  await page.getByRole("link", { name: "Everything in the audit log" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Audit log" })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("Let them back in")).toBeVisible();
  await expect(page.getByText(/^Account paused and signed out/)).toHaveCount(0);
});

test("a lost laptop is signed out by name, and a new code can be asked for", async ({
  page,
  browser,
}) => {
  const email = testEmail("lost");
  const auth = await joinFromInvite(page, await ownerInvitePath(email), "Lou Lost");
  const laptop = await (
    await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
  ).newPage();
  await laptop.goto("/admin/sign-in");
  await laptop.getByLabel("Your Admin email").fill("wrong@example.com");
  await laptop.getByRole("button", { name: "Continue" }).click();
  await laptop.getByLabel("Code from the email").fill("000000");
  await laptop.getByLabel("Authenticator code").fill("000000");
  await laptop.getByRole("button", { name: "Sign in" }).click();
  await expect(laptop.getByText("Those codes did not work.")).toBeVisible();
  await laptop.getByRole("button", { name: "Use another email" }).click();
  await laptop.getByLabel("Your Admin email").fill(email);
  await laptop.getByRole("button", { name: "Continue" }).click();
  await expect(laptop.getByText(`If ${email} can open Admin`)).toBeVisible();
  await expect(laptop.getByText("Those codes did not work.")).toHaveCount(0);
  await latestEmail(email, /is your Connect Admin code/, 0);
  const again = Date.now();
  await laptop.getByRole("button", { name: "Send a new code" }).click();
  await expect(laptop.getByText(/^Asked for a new code/)).toBeVisible();
  const mail = await latestEmail(email, /is your Connect Admin code/, again);
  await laptop.getByLabel("Code from the email").fill(/(\d{6})/.exec(mail.subject)![1]!);
  await laptop.getByLabel("Authenticator code").fill(await auth.code());
  await laptop.getByRole("button", { name: "Sign in" }).click();
  await expect(laptop).toHaveURL(/\/admin$/);

  await page.goto("/admin/security");
  const row = page.getByRole("row").filter({ hasText: "Lou Lost" });
  await row.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("status", { name: "Result" })).toContainText(/^Signed out: Chrome/);
  await laptop.goto("/admin/users");
  await expect(laptop).toHaveURL(/\/admin\/sign-in/);
  await page.goto("/admin/audit");
  await expect(page.getByText("Signed out other devices", { exact: true }).last()).toBeVisible();
});
