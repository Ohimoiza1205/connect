import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { Client } from "pg";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import { databaseUrl, finishWelcome, latestEmail, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Phase 17: service checks, alerts, job history, live meetings with an emergency end, reports.
databaseUrl();
test.describe.configure({ timeout: 150_000 });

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

async function sql(query: string, params: unknown[] = []) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await client.query(query, params);
  } finally {
    await client.end();
  }
}

test("readiness reports each service without details", async ({ request }) => {
  const res = await request.get("/api/health/ready");
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { status: string; services: Record<string, string> };
  expect(body.status).toBe("ok");
  expect(body.services.database).toBe("ok");
  expect(Object.keys(body.services).sort()).toEqual([
    "collab",
    "database",
    "disk",
    "email",
    "jobs",
    "media",
    "scanner",
  ]);
  expect(JSON.stringify(body)).not.toMatch(/participants|connections|@/);
});

test("operations: alerts are raised, emailed and handled; a live meeting can be ended", async ({
  browser,
  page,
}) => {
  test.skip(test.info().project.name === "phone", "one browser is enough for Admin");
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  const ownerEmail = testEmail("opsowner");
  await joinFromInvite(page, await ownerInvitePath(ownerEmail), "Ola Ops");

  // Five failed Admin sign-ins in the last minutes, then the jobs run.
  await sql(`DELETE FROM ops_alert WHERE key = 'staff_sign_in_failures'`);
  for (let i = 0; i < 5; i++) {
    await sql(
      `INSERT INTO audit_event (id, action, "actorKind", "createdAt") VALUES ($1, 'staff_sign_in_failed', 'staff', now())`,
      [`opsfail${Date.now()}${i}`],
    );
  }
  await sql(`DELETE FROM reminder_sent WHERE key LIKE 'alerts:%'`);
  const started = Date.now();
  const tick = await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${jobsSecret()}` },
  });
  expect(tick.ok()).toBe(true);
  const ran = (await tick.json()) as { alerts: { opened: number } | null };
  expect(ran.alerts?.opened).toBeGreaterThanOrEqual(1);
  const mail = await latestEmail(ownerEmail, /^Connect alert: .*failed Admin sign-ins/, started);
  expect(mail.text).toContain("/admin/operations");

  // A host starts a meeting.
  const hostCtx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("opshost"));
  await finishWelcome(host, "Hana Host", 3, 1979);
  await expect(host).toHaveURL(/\/home$/);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const code = new URL(host.url()).pathname.split("/").at(-1)!;
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  await page.goto("/admin");
  // Today puts it first, says what to do, and keeps the number in the menu.
  await expect(
    page
      .getByRole("region", { name: "Waiting for you" })
      .getByRole("row", { name: /^Urgent: .*failed Admin sign-ins/ }),
  ).toBeVisible();
  await expect(page.getByText("They cannot get in without your authenticator app.")).toBeVisible();
  await page.goto("/admin/operations");
  await expect(page.getByRole("heading", { name: "Operations" })).toBeVisible();
  const services = page.getByRole("region", { name: "Services" });
  for (const name of ["Database", "Video calls (LiveKit)", "Whiteboards (sync server)"]) {
    await expect(services.getByRole("row").filter({ hasText: name })).toContainText("Working");
  }
  await expect(services.getByRole("row").filter({ hasText: "Background jobs" })).toContainText(
    "Working",
  );
  // Nobody needs to look inside while all of it works.
  const alertRow = page
    .getByRole("region", { name: "Open alerts" })
    .getByRole("row")
    .filter({ hasText: "failed Admin sign-ins" });
  await expect(alertRow).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(axe.violations).toEqual([]);

  // The live meeting shows with its host and one person; staff end it with a reason.
  await page.goto("/admin/live");
  const meetingRow = page
    .getByRole("region", { name: "Live meetings" })
    .getByRole("row")
    .filter({ hasText: "Hana Host" })
    .filter({ hasText: `Code ends in ${code.slice(-3)}` });
  await expect(meetingRow).toBeVisible();
  // The whole code would let staff into the call.
  await expect(page.getByText(code)).toHaveCount(0);
  await meetingRow.getByText("End meeting").click();
  await meetingRow.getByLabel("Reason").fill("Emergency test of the end button");
  await meetingRow.getByRole("button", { name: "End for everyone" }).click();
  // The page refreshes and the meeting is gone from the list.
  await expect(meetingRow).toHaveCount(0, { timeout: 15_000 });
  await expect(host.getByText("The meeting has ended for everyone")).toBeVisible({
    timeout: 15_000,
  });
  const ended = await sql(
    `SELECT reason FROM audit_event WHERE action = 'admin_ended_meeting' AND "targetId" = (SELECT id FROM meeting WHERE code = $1)`,
    [code],
  );
  expect(ended.rows[0]?.reason).toBe("Emergency test of the end button");

  // Handling the alert.
  await page.goto("/admin/operations");
  const again = page
    .getByRole("region", { name: "Open alerts" })
    .getByRole("row")
    .filter({ hasText: "failed Admin sign-ins" });
  await again.getByRole("button", { name: "Mark as handled" }).click();
  // It leaves the open list for "Recently handled".
  await expect(again).toHaveCount(0);
  await page.getByText("Recently handled").click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "failed Admin sign-ins" }).first(),
  ).toBeVisible();

  // The same failures are still within the 15 minutes that the rule looks at: it stays handled.
  await sql(`DELETE FROM reminder_sent WHERE key LIKE 'alerts:%'`);
  await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${jobsSecret()}` },
  });
  await page.reload();
  await expect(again).toHaveCount(0);

  // Job history shows the tick, and the usage report downloads without personal data.
  await page.reload();
  const jobs = page.locator("details").filter({ has: page.getByText("Background jobs").first() });
  if ((await jobs.last().getAttribute("open")) === null) {
    await page.getByRole("heading", { name: "Background jobs" }).click();
  }
  await expect(
    page.getByRole("region", { name: "Background jobs" }).getByRole("row").filter({
      hasText: "Every minute: reminders",
    }),
  ).not.toContainText("Never");
  const report = await page.request.get("/admin/operations/usage-report");
  expect(report.status()).toBe(200);
  const csv = await report.text();
  expect(csv.split("\r\n")[0]).toBe(
    '"date_utc","new_accounts","finished_sign_up","meetings_created","boards_created","classes_created","data_downloads","accounts_erased","people_signed_in"',
  );
  expect(csv.split("\r\n")).toHaveLength(91);
  expect(csv).not.toContain("@");
  await hostCtx.close();
});

test("the usage report and operations need a staff role", async ({ page }) => {
  expect((await page.request.get("/admin/operations/usage-report")).url()).toMatch(
    /\/admin\/sign-in\?next=%2Fadmin%2F/,
  );
  await page.goto("/admin/operations");
  await expect(page).toHaveURL(/\/admin\/sign-in\?next=%2Fadmin%2Foperations$/);
});
