import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import { Client } from "pg";
import { databaseUrl, keptLesson, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

async function userIdFor(email: string): Promise<string> {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    const r = await client.query('SELECT id FROM "user" WHERE email = $1', [email]);
    return (r.rows[0] as { id: string } | undefined)?.id ?? "";
  } finally {
    await client.end();
  }
}

// Phase 18: every signed-in page, in light and dark, on desktop and phone (each Playwright
// project), checked with axe against WCAG 2.2 AA, plus page structure: one h1, a working skip
// link, no sideways scrolling.

test.describe.configure({ timeout: 300_000 });

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function person(browser: Browser, label: string, name: string) {
  const email = testEmail(label);
  const ctx = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    permissions: ["camera", "microphone"],
  });
  const page = await ctx.newPage();
  await signIn(page, email);
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page, email };
}

const base = `http://localhost:${process.env.E2E_PORT ?? 3100}`;

async function check(
  page: Page,
  path: string,
  problems: string[],
  opts: { skipLink?: boolean } = {},
) {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    // Light is the default whatever the device says; dark is the person's own choice (D-045).
    await page.context().addCookies([{ name: "connect.theme", value: scheme, url: base }]);
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const axe = await new AxeBuilder({ page })
      .withTags(TAGS)
      // The whiteboard canvas library draws its own toolbar; its internals are covered by
      // Excalidraw's own accessibility work, and our controls around it are still checked.
      .exclude(".excalidraw")
      .analyze();
    for (const v of axe.violations) {
      problems.push(
        `${path} (${scheme}): ${v.id}: ${v.nodes
          .map((n) => n.target.join(" "))
          .slice(0, 3)
          .join(" | ")}`,
      );
    }
  }
  const h1 = await page.locator("h1").count();
  if (h1 !== 1) problems.push(`${path}: ${h1} h1 elements`);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 1) problems.push(`${path}: scrolls sideways by ${overflow}px`);
  if (opts.skipLink !== false) {
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
    if (!/^Skip to/.test(first))
      problems.push(`${path}: first Tab stop is "${first}", not a skip link`);
  }
}

test("every app page passes WCAG 2.2 AA checks in light and dark", async ({ browser }) => {
  const problems: string[] = [];
  const t = await person(browser, "a11yteacher", "Tess Teacher");
  const s = await person(browser, "a11ystudent", "Stu Student");

  // A class with an assignment the student has started.
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Biology");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Biology" })).toBeVisible();
  const classPath = new URL(t.page.url()).pathname;
  const code = (await t.page.getByTestId("class-code").textContent())!.trim();
  await s.page.goto(`/classes/join/${code}`);
  await s.page.getByRole("button", { name: "Join class" }).click();
  await expect(s.page.getByRole("heading", { level: 1, name: "Biology" })).toBeVisible();
  await t.page.goto(`${classPath}/classwork`);
  await t.page.getByRole("link", { name: "Create assignment" }).click();
  await t.page.getByLabel("Title", { exact: true }).fill("Cell diagram");
  await t.page.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t.page.getByRole("heading", { level: 2, name: "Cell diagram" })).toBeVisible();
  const assignmentPath = new URL(t.page.url()).pathname;

  // A scheduled meeting, a board and a conversation.
  await t.page.goto("/meetings/new");
  await t.page.getByLabel("Title").fill("Parents evening");
  await t.page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(t.page.getByText("Saved", { exact: true })).toBeVisible();
  const meetingPath = new URL(t.page.url()).pathname;
  const meetingCode = `/m/${(await t.page.locator("text=/^Code: /").textContent())!.match(/[a-z]{3}-[a-z]{4}-[a-z]{3}/)![0]}`;
  await t.page.goto("/meetings/booking");
  await t.page.getByRole("button", { name: "Make the page" }).click();
  const bookPath = (await t.page.getByRole("link", { name: "See it" }).getAttribute("href"))!;
  await t.page.goto("/boards");
  await t.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(t.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const boardPath = new URL(t.page.url()).pathname;
  await s.page.goto("/messages");
  await s.page.getByRole("button", { name: "Message Tess Teacher" }).click();
  await expect(s.page.getByRole("heading", { level: 1, name: "Tess Teacher" })).toBeVisible();
  const convPath = new URL(s.page.url()).pathname;
  await s.page.getByLabel("Message", { exact: true }).fill("Hello");
  await s.page.getByLabel("Message", { exact: true }).press("Enter");
  await expect(s.page.getByText("Hello", { exact: true })).toBeVisible();
  const studentId = await userIdFor(s.email);
  const lessonPath = `/lessons/${(await keptLesson(classPath.split("/").at(-1)!)).id}`;

  for (const path of [
    "/home",
    "/meetings",
    "/meetings/new",
    "/meetings/booking",
    bookPath,
    meetingPath,
    `${meetingPath}/edit`,
    "/boards",
    "/calendar",
    "/messages",
    convPath,
    "/notifications",
    "/settings",
    "/settings/profile",
    "/settings/appearance",
    "/settings/security",
    "/settings/notifications",
    "/settings/privacy",
    "/report",
    "/classes",
    "/classes/new",
    classPath,
    `${classPath}/classwork`,
    `${classPath}/people`,
    `${classPath}/grades`,
    `${classPath}/lessons`,
    `${classPath}/attendance`,
    `${classPath}/settings`,
    `${classPath}/assignments/new`,
    assignmentPath,
    `${assignmentPath}/edit`,
  ]) {
    await check(t.page, path, problems);
  }
  if (studentId) await check(t.page, `${assignmentPath}/students/${studentId}`, problems);
  // Full-screen pages without the app header have no skip link.
  await check(t.page, boardPath, problems, { skipLink: false });
  await check(t.page, lessonPath, problems, { skipLink: false });
  await check(t.page, meetingCode, problems, { skipLink: false });
  for (const path of [assignmentPath, convPath, bookPath, "/classes", "/home"]) {
    await check(s.page, path, problems);
  }

  // Signed-out pages.
  const anonCtx = await browser.newContext();
  const anon = await anonCtx.newPage();
  for (const path of ["/sign-in", "/sign-up", "/too-young", "/parent", "/parent/x", "/guardian/x"])
    await check(anon, path, problems, { skipLink: false });
  await anonCtx.close();

  await t.ctx.close();
  await s.ctx.close();
  expect(problems).toEqual([]);
});

test("every Admin page passes WCAG 2.2 AA checks in light and dark", async ({ browser, page }) => {
  // Admin needs somebody to show, also when this is the first test on an empty database.
  const someone = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const visitor = await someone.newPage();
  await signIn(visitor, testEmail("a11yuser"));
  await finishWelcome(visitor, "Uma User", 3, 1988);
  await expect(visitor).toHaveURL(/\/home$/);
  await someone.close();
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await joinFromInvite(page, await ownerInvitePath(testEmail("a11yowner")), "Ada Admin");
  const problems: string[] = [];
  await page.goto("/admin/users");
  const userHref = await page.locator("a[href^='/admin/users/']").first().getAttribute("href");
  for (const path of [
    "/admin",
    "/admin/users",
    ...(userHref ? [userHref] : []),
    "/admin/signups",
    "/admin/reports",
    "/admin/feedback",
    "/admin/operations",
    "/admin/security",
    "/admin/audit",
    "/admin/brakes",
    "/admin/joining",
    "/admin/live",
    "/admin/calls",
    "/admin/calls/history",
    "/admin/calls/day",
    "/admin/calls/compare",
    "/admin/calls/people",
    "/admin/legal",
    "/admin/staff",
    "/admin/settings",
  ]) {
    await check(page, path, problems);
  }
  expect(problems).toEqual([]);
});
