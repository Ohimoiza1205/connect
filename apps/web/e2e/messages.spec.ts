import path from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import { databaseUrl, finishWelcome, latestEmail, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Phase 13: notifications with email settings and unsubscribe, the calendar and its private
// feed, reminders from the jobs endpoint, direct messages with files, block and report, and a
// ringing call that is declined.

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(label);
  await signIn(page, email);
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page, email };
}

function jobsSecret(): string {
  if (!process.env.JOBS_SECRET) {
    try {
      process.loadEnvFile(path.join(__dirname, "..", ".env.local"));
    } catch {
      // CI sets it in the environment.
    }
  }
  return process.env.JOBS_SECRET ?? "";
}

async function sql(query: string, params: unknown[]) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await client.query(query, params);
  } finally {
    await client.end();
  }
}

function unread(page: Page) {
  return page.getByTestId("unread-count");
}

test("notifications, calendar, reminders, messages and calls", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name === "phone", "one run is enough; the phone check is below");
  test.setTimeout(180_000);
  const t = await person(browser, "dmteacher", "Tara Teacher");
  const s = await person(browser, "dmstudent", "Sam Student");

  // A class joins them.
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("History");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "History" })).toBeVisible();
  const classUrl = t.page.url();
  const code = (await t.page.getByTestId("class-code").textContent())!.trim();
  await s.page.goto(`/classes/join/${code}`);
  await s.page.getByRole("button", { name: "Join class" }).click();
  // The page before has the same heading.
  await expect(s.page).not.toHaveURL(/\/join\//);

  // Sam turns on emails for announcements.
  await s.page.goto("/settings/notifications");
  await s.page.getByLabel("Class announcements").check({ force: true });
  await expect(s.page.getByText("Saved", { exact: true })).toBeVisible();
  // Only what can happen to Sam, who teaches nothing, is listed.
  await expect(s.page.getByLabel("Work turned in by students")).toHaveCount(0);

  // An announcement reaches Sam in the app and by email.
  const before = Date.now() - 1000;
  await t.page.goto(classUrl);
  await t.page.getByLabel("Share something with your class").fill("Field trip on Friday");
  await t.page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(t.page.getByText("Field trip on Friday")).toBeVisible();
  await s.page.goto("/home");
  await expect(unread(s.page)).toHaveText(/^1/);
  await s.page.getByRole("link", { name: /^Notifications/ }).click();
  await s.page.getByRole("link", { name: /Tara Teacher posted in History/ }).click();
  await expect(s.page).toHaveURL(classUrl);
  await expect(unread(s.page)).toHaveCount(0);
  const mail = await latestEmail(s.email, /posted in History/, before);
  expect(mail.text).toContain("Field trip on Friday");
  const unsubscribe = /Turn them off: (\S+)/.exec(mail.text)![1]!;

  // The unsubscribe link changes nothing until the button is pressed.
  await s.page.goto(unsubscribe);
  await s.page.getByRole("button", { name: "Turn off emails" }).click();
  await expect(s.page.getByRole("heading", { name: "Emails turned off" })).toBeVisible();
  await s.page.goto("/settings/notifications");
  await expect(s.page.getByLabel("Class announcements")).not.toBeChecked();
  // A forged link does nothing.
  await s.page.goto(unsubscribe.replace(/s=[^&]+/, "s=forged"));
  await s.page.getByRole("button", { name: "Turn off emails" }).click();
  await expect(s.page.getByRole("heading", { name: "This link does not work" })).toBeVisible();

  // An assignment due soon shows on the calendar, in the feed, and gets a reminder.
  await t.page.goto(`${classUrl}/assignments/new`);
  await t.page.getByLabel("Title", { exact: true }).fill("Essay on the Silk Road");
  await t.page.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(
    t.page.getByRole("heading", { level: 2, name: "Essay on the Silk Road" }),
  ).toBeVisible();
  const assignmentId = t.page.url().split("/").pop()!;
  await sql(`UPDATE "assignment" SET "dueAt" = now() + interval '3 hours' WHERE id = $1`, [
    assignmentId,
  ]);
  await s.page.goto("/calendar");
  await expect(s.page.getByRole("link", { name: "Essay on the Silk Road" })).toBeVisible();
  await expect(s.page.getByText(/Not turned in yet/).first()).toBeVisible();
  await s.page.getByRole("button", { name: /^Show this in Google/ }).click();
  await s.page.getByRole("button", { name: "Get a calendar address" }).click();
  const feed = await s.page.getByLabel("Your private calendar address").inputValue();
  const ics = await s.page.request.get(feed);
  expect(ics.status()).toBe(200);
  expect(await ics.text()).toContain("SUMMARY:Due: Essay on the Silk Road (History)");
  await s.page.getByRole("button", { name: "Make a new address" }).click();
  await expect(s.page.getByLabel("Your private calendar address")).not.toHaveValue(feed);
  expect((await s.page.request.get(feed)).status()).toBe(404);

  const secret = jobsSecret();
  test.skip(!secret, "JOBS_SECRET is not set");
  const tick = await s.page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${secret}` },
  });
  expect(tick.status()).toBe(200);
  expect((await s.page.request.post("/api/jobs/tick")).status()).toBe(403);
  await s.page.goto("/notifications");
  await expect(s.page.getByText(/Essay on the Silk Road is due in 3 hours/)).toBeVisible();

  // Direct messages between classmates, with a file.
  await s.page.goto("/messages");
  await s.page.getByLabel("Name or email address").fill("tara");
  await s.page.getByRole("button", { name: "Message Tara Teacher" }).click();
  await expect(s.page.getByRole("heading", { level: 1, name: "Tara Teacher" })).toBeVisible();
  const convUrl = s.page.url();
  await s.page.getByLabel("Message", { exact: true }).fill("Can I hand the essay in late?");
  await s.page.getByLabel("Message", { exact: true }).press("Enter");
  await expect(
    s.page.getByRole("region", { name: "Messages" }).getByText("Can I hand the essay in late?"),
  ).toBeVisible();
  await s.page.locator("input#dm-file").setInputFiles({
    name: "draft.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% draft\n"),
  });
  await expect(s.page.getByRole("link", { name: /draft\.pdf/ })).toBeVisible();
  const fileHref = (await s.page.getByRole("link", { name: /draft\.pdf/ }).getAttribute("href"))!;

  await t.page.goto("/messages");
  await expect(t.page.getByText("(new messages)")).toHaveCount(1);
  await t.page.getByRole("link", { name: /Sam Student/ }).click();
  await expect(t.page.getByText("Can I hand the essay in late?")).toBeVisible();
  await expect(t.page.getByText("(new messages)")).toHaveCount(0);
  expect((await t.page.request.get(fileHref)).status()).toBe(200);
  await t.page.getByLabel("Message", { exact: true }).fill("Yes, by Monday.");
  await t.page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(s.page.getByRole("paragraph").filter({ hasText: "Yes, by Monday." })).toBeVisible({
    timeout: 15_000,
  });

  // Someone outside the conversation sees nothing.
  const o = await person(browser, "dmoutsider", "Olu Outsider");
  expect((await o.page.goto(convUrl))?.status()).toBe(404);
  expect((await o.page.request.get(fileHref)).status()).toBe(404);

  // A ringing call that is declined.
  await t.page.goto("/home");
  await s.page.goto(convUrl);
  await s.page.getByRole("button", { name: "Call" }).click();
  await expect(s.page).toHaveURL(/\/m\//);
  const ring = t.page.getByRole("alertdialog", { name: "Sam Student is calling" });
  await expect(ring).toBeVisible({ timeout: 15_000 });
  // One press was enough for the caller: already in the call, watching it ring.
  await expect(s.page.getByRole("heading", { name: "Tara Teacher" })).toBeVisible();
  await expect(s.page.getByRole("button", { name: "End call" })).toBeVisible();
  await ring.getByRole("button", { name: "Decline" }).click();
  await expect(ring).toHaveCount(0);
  await expect(s.page.getByText("Tara can't talk right now")).toBeVisible({
    timeout: 15_000,
  });

  // Report and block: the reporter's copy goes to staff, and messages stop.
  await t.page.goto(convUrl);
  await t.page.getByRole("button", { name: "Block or report Sam Student" }).click();
  await t.page.getByLabel("Spam or scams").check();
  await t.page.getByRole("button", { name: "Send report" }).click();
  await expect(t.page.getByText(/Your report was sent/)).toBeVisible();
  const report = await sql(
    `SELECT reason, excerpt FROM "user_report" r JOIN "user" u ON u.id = r."targetId" WHERE u.email = $1`,
    [s.email],
  );
  expect(report.rows[0]).toMatchObject({ reason: "spam" });
  expect(report.rows[0].excerpt).toContain("Can I hand the essay in late?");
  await t.page.reload();
  await expect(t.page.getByRole("button", { name: "Unblock Sam Student" })).toBeVisible();
  await s.page.goto(convUrl);
  await expect(s.page.getByText("You can't message or call this person on Connect.")).toBeVisible();
  await expect(s.page.getByRole("button", { name: "Call" })).toHaveCount(0);

  for (const p of [t, s, o]) await p.ctx.close();
});

test("messages and calendar work on a phone and pass accessibility checks", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone layout only");
  const a = await person(browser, "dmphone", "Pat Phone");
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const url of ["/messages", "/calendar", "/notifications", "/settings/notifications"]) {
    await a.page.goto(url);
    const results = await new AxeBuilder({ page: a.page }).analyze();
    expect(results.violations, url).toEqual([]);
  }

  // A phone lists the days, a tablet held upright shows the week.
  await a.page.goto("/calendar");
  const week = a.page.getByText("Press a time to plan a meeting.");
  await expect(week).toBeHidden();
  await expect(a.page.getByRole("link", { name: "Schedule", exact: true })).toHaveCount(1);
  await a.page.setViewportSize({ width: 820, height: 1180 });
  await expect(week).toBeVisible();
  await a.ctx.close();
});
