import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// Search: finds a person's own things and nothing else, and turns a line into a meeting.

async function sql<T extends object>(text: string, values: unknown[]): Promise<T[]> {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

async function person(browser: Browser, label: string, name: string) {
  const email = testEmail(label);
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, email);
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page, email };
}

type Hit = { kind: string; title: string; detail: string; href: string };

async function search(page: Page, q: string) {
  const origin = new URL(page.url()).origin;
  const res = await page.request.post("/api/me/search", { data: { q }, headers: { origin } });
  return { status: res.status(), hits: ((await res.json()) as { hits?: Hit[] }).hits ?? [] };
}

test("search finds what is yours and nothing else", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "access rules do not depend on the screen");
  test.setTimeout(120_000);
  const t = await person(browser, "findteacher", "Thea Finder");
  const s = await person(browser, "findstudent", "Seth Finder");
  const x = await person(browser, "findstranger", "Xena Other");

  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Zephyr Studies");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Zephyr Studies" })).toBeVisible();
  const classId = new URL(t.page.url()).pathname.split("/").at(-1)!;
  await sql(
    `INSERT INTO class_member (id, "classId", "userId", role)
     SELECT gen_random_uuid(), $1, id, 'student' FROM "user" WHERE email = $2`,
    [classId, s.email],
  );
  await sql(
    `INSERT INTO assignment (id, "classId", "authorId", title, "updatedAt")
     SELECT gen_random_uuid(), $1, id, 'Zephyr map 50%', now() FROM "user" WHERE email = $2`,
    [classId, t.email],
  );
  await sql(
    `INSERT INTO board (id, "ownerId", title, "updatedAt")
     SELECT gen_random_uuid(), id, 'Zephyr sketch', now() FROM "user" WHERE email = $1`,
    [t.email],
  );

  const kinds = async (page: Page, q: string) =>
    (await search(page, q)).hits.map((h) => `${h.kind}:${h.title}`).sort();
  expect(await kinds(t.page, "zephyr")).toEqual([
    "assignment:Zephyr map 50%",
    "board:Zephyr sketch",
    "class:Zephyr Studies",
  ]);
  // The student sees the class and its work, not the teacher's own board.
  expect(await kinds(s.page, "zephyr")).toEqual([
    "assignment:Zephyr map 50%",
    "class:Zephyr Studies",
  ]);
  expect(await kinds(x.page, "zephyr")).toEqual([]);
  // Classmates find each other; a stranger is not in any directory, and no address is shown.
  expect(await kinds(s.page, "finder")).toEqual(["person:Thea Finder"]);
  expect(await kinds(x.page, "finder")).toEqual([]);
  expect(await kinds(x.page, t.email.slice(0, 12))).toEqual([]);
  expect(JSON.stringify(await search(s.page, "finder"))).not.toContain("@");
  // A percent sign is a percent sign.
  expect(await kinds(t.page, "50%")).toEqual(["assignment:Zephyr map 50%"]);
  expect(await kinds(t.page, "%%")).toEqual([]);

  // Blocking works in both directions, and leaving the class ends everything.
  await sql(
    `INSERT INTO user_block ("blockerId", "blockedId")
     SELECT (SELECT id FROM "user" WHERE email = $1), (SELECT id FROM "user" WHERE email = $2)`,
    [t.email, s.email],
  );
  expect(await kinds(s.page, "finder")).toEqual([]);
  expect(await kinds(t.page, "finder")).toEqual([]);
  await sql(`UPDATE class_member SET state = 'removed' WHERE "classId" = $1 AND role = 'student'`, [
    classId,
  ]);
  expect(await kinds(s.page, "zephyr")).toEqual([]);

  expect((await search(t.page, "z")).status).toBe(400);
  expect((await search(t.page, "z".repeat(61))).status).toBe(400);
  const foreign = await t.page.request.post("/api/me/search", {
    data: { q: "zephyr" },
    headers: { origin: "https://example.org" },
  });
  expect(foreign.status()).toBe(403);
  await x.ctx.clearCookies();
  expect((await search(x.page, "zephyr")).status).toBe(403);
  await Promise.all([t.ctx.close(), s.ctx.close(), x.ctx.close()]);
});

test("one line becomes a meeting, and settings are found by plain words", async ({ browser }) => {
  const p = await person(browser, "findline", "Lina Line");
  const { page } = p;
  await page.getByRole("button", { name: "Search" }).click();
  const box = page.getByRole("combobox", { name: "Search or say what to do" });
  await expect(box).toBeFocused();
  await expect(page.getByRole("option", { name: "Start a meeting now" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await box.fill("dark");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/settings\/appearance$/);

  await page.keyboard.press("Control+k");
  await box.fill("Algebra review jan 5 4pm for 45 min with Nobody Known");
  await expect(page.getByRole("option", { selected: true })).toContainText(
    "Schedule Algebra review",
  );
  await expect(page.getByRole("option", { selected: true })).toContainText("January 5");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/meetings\/new$/);
  await expect(page.getByLabel("Title")).toHaveValue("Algebra review");
  await expect(page.getByLabel("Date")).toHaveValue(/-01-05$/);
  await expect(page.getByLabel("Start time")).toHaveValue("16:00");
  await expect(page.getByLabel("Length")).toHaveValue("45");
  await expect(page.getByText(/Choose Nobody Known yourself/)).toBeVisible();

  // Escape closes it and gives the focus back.
  await page.getByRole("button", { name: "Search" }).click();
  await box.fill("qqqqqq");
  await expect(page.getByText('Nothing found for "qqqqqq".')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search" })).toBeFocused();

  // A page that is gone still looks like the app.
  const gone = await page.goto("/classes/00000000-0000-4000-8000-000000000000");
  expect(gone?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page is not here for you");
  await page.getByRole("link", { name: "Back to Home" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await p.ctx.close();
});
