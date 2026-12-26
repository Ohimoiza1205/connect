import { expect, type Browser, type Page } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import {
  databaseUrl,
  endForEveryone,
  finishWelcome,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";
import { test } from "./test";

// Every call that ends leaves a record in Admin (D-100): when, how long, how many, and how it
// went. Never what was said, and never who else was there.
databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  return ctx.newPage();
}

async function person(browser: Browser, name: string) {
  const page = await visitor(browser);
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

const controls = (p: Page) => p.getByRole("toolbar", { name: "Call controls" });

async function tick(page: Page) {
  const res = await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
  });
  expect(res.status()).toBe(200);
}

test("a call is in the history as soon as it ends, with its length and without names", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const [{ page: host }, admin, guest] = await Promise.all([
    person(browser, "Hanna Historia"),
    visitor(browser),
    visitor(browser),
  ]);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  const end = link.slice(-3);
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(controls(host)).toBeVisible();
  await guest.goto(link);
  await guest.getByLabel("Your name").fill("Gwen Geheim");
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(controls(guest)).toBeVisible({ timeout: 15_000 });
  await expect(guest.getByText("Hanna Historia", { exact: true })).toBeVisible({ timeout: 20_000 });

  // While it goes on, it is there too.
  await joinFromInvite(admin, await ownerInvitePath(testEmail("calls")), "Ada Admin");
  const list = `/admin/calls/history?code=${end}`;
  const row = admin.getByRole("row").filter({ hasText: "Hanna Historia" });
  await expect(async () => {
    await admin.goto(list);
    await expect(row).toContainText("Going on", { timeout: 1000 });
    await expect(row).toContainText("1 guest", { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await tick(admin);

  await endForEveryone(host);
  await expect(guest.getByText(/ended/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(async () => {
    await admin.goto(list);
    await expect(row).not.toContainText("Going on", { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  // Pretend that it took half an hour, so that it counts as a call where people met.
  await sql(
    `UPDATE call_record SET "startedAt" = "endedAt" - interval '30 minutes' WHERE "codeEnd" = $1`,
    [end],
  );
  await admin.goto(list);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("30 min");
  await expect(row).toContainText("Went well");
  await expect(row).toContainText("Instant meeting");

  // The call itself: how it ended and who was there when, as "Guest 1".
  await row.getByRole("link").first().click();
  await expect(admin).toHaveURL(/\/admin\/calls\/[0-9a-f-]{36}$/);
  await expect(admin.getByText("The host ended it for everyone")).toBeVisible();
  await expect(admin.getByText("Guest 1", { exact: true })).toBeVisible();
  await expect(admin.getByText("Gwen Geheim")).toHaveCount(0);
  expect(await admin.content()).not.toContain("Geheim");

  // A filter keeps it or leaves it out, on every page alike.
  await admin.goto(`${list}&kind=instant&length=30&ending=host`);
  await expect(row).toHaveCount(1);
  await admin.goto(`${list}&kind=call`);
  await expect(row).toHaveCount(0);
  await admin.goto(`/admin/calls/compare?code=${end}&by=size&split=kind`);
  await expect(admin.getByRole("table")).toContainText("2");

  // As a file: a row for each call, without the host.
  const csv = await admin.request.get(`/admin/calls/export?code=${end}`);
  expect(csv.status()).toBe(200);
  const text = await csv.text();
  expect(text.trim().split("\n")).toHaveLength(2);
  expect(text).not.toMatch(/Hanna|Gwen/);
  // Looking and downloading are both in the audit log, under the name of who did it.
  const logged = await sql<{ action: string }>(
    `SELECT DISTINCT e.action FROM audit_event e JOIN audit_event mine ON mine."actorId" = e."actorId"
     WHERE mine.action = 'admin_exported_report' AND mine.meta->>'report' = 'calls'
       AND mine."createdAt" > now() - interval '1 minute' AND e.action LIKE 'admin_%calls'`,
  );
  expect(logged).toEqual([{ action: "admin_viewed_calls" }]);
});

test("a direct call says that somebody hung up, and a practice call is no call", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const [{ page: ada }, { page: ben, email }, { page: solo, email: soloEmail }] = await Promise.all(
    [person(browser, "Ada Anruf"), person(browser, "Ben Bereit"), person(browser, "Sol Solo")],
  );
  await ada.goto("/messages");
  await ada.getByLabel(/email/i).fill(email);
  await ada.getByLabel(/email/i).press("Enter");
  await expect(ada).toHaveURL(/\/messages\/.+/);
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await ben
    .getByRole("alertdialog", { name: "Ada Anruf is calling" })
    .getByRole("button", { name: "Voice only" })
    .click({ timeout: 15_000 });
  await expect(controls(ben)).toBeVisible();
  await expect(ben.locator("video").first()).toBeVisible({ timeout: 15_000 });
  await ben.getByRole("button", { name: "End call" }).click();
  await expect(ada.getByRole("heading", { name: "Call ended" })).toBeVisible();
  await expect
    .poll(async () =>
      sql(
        `SELECT r.kind, r.ending, r.people FROM call_record r JOIN "user" u ON u.id = r."hostId"
         WHERE u.name = 'Ada Anruf' AND r."startedAt" > now() - interval '3 minutes' AND r."endedAt" IS NOT NULL
         ORDER BY r."startedAt" DESC LIMIT 1`,
      ),
    )
    .toEqual([{ kind: "call", ending: "hangup", people: 2 }]);

  await solo.getByRole("button", { name: /Try a practice call/ }).click();
  await solo.getByRole("button", { name: "Start practice call" }).click();
  await expect(controls(solo)).toBeVisible({ timeout: 20_000 });
  await tick(solo);
  expect(
    await sql(
      `SELECT r.id FROM call_record r JOIN "user" u ON u.id = r."hostId" WHERE u.email = $1`,
      [soloEmail],
    ),
  ).toEqual([]);
});

test("only staff who may see numbers see calls", async ({ browser }) => {
  const agent = await visitor(browser);
  await joinFromInvite(
    agent,
    await ownerInvitePath(testEmail("support"), "support"),
    "Sam Support",
  );
  await expect(agent.getByRole("link", { name: "Calls", exact: true })).toHaveCount(0);
  for (const path of ["", "/history", "/day", "/compare", "/people"]) {
    const res = await agent.goto(`/admin/calls${path}`);
    expect(res?.status(), path).toBe(403);
  }
  expect((await agent.request.get("/admin/calls/export")).status()).toBe(403);
});
