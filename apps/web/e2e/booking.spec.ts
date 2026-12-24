import { expect, test, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";

// D-083: a page where others book a time, and meetings that repeat in more ways.
databaseUrl();
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 15_000 });

async function person(browser: Browser, slug: string, name: string, year = 1980) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(slug);
  await signIn(page, email);
  await finishWelcome(page, name, 4, year);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

/** Opens the page of a host and picks the first time of the second day. */
async function pick(p: Page, path: string) {
  await p.goto(path);
  await p.getByRole("group", { name: "Day", exact: true }).locator("label").nth(1).click();
  const first = p.locator("input[name=at]").first();
  const at = (await first.getAttribute("value"))!;
  await p
    .locator("label")
    .filter({ has: p.locator("input[name=at]") })
    .first()
    .click();
  return at;
}

test("a time is booked once, and given back", async ({ browser }, info) => {
  const [host, ada, bo] = await Promise.all([
    person(browser, "bookhost", "Hana Host"),
    person(browser, "bookada", "Ada Early"),
    person(browser, "bookbo", "Bo Late"),
  ]);
  await host.page.goto("/meetings");
  await host.page.getByRole("link", { name: "Let others book time with you" }).click();
  await host.page.getByLabel("What is it for?").fill("Piano advice");
  await host.page.getByLabel("Saturday", { exact: true }).check();
  await host.page.getByLabel("Saturday to").fill("08:00");
  await host.page.getByRole("button", { name: "Make the page" }).click();
  await expect(host.page.getByText("Each day must end after it begins.")).toBeVisible();
  await host.page.getByLabel("Saturday to").fill("12:00");
  await host.page.getByRole("button", { name: "Make the page" }).click();
  await expect(host.page.getByRole("region", { name: "Your link" })).toBeVisible();
  await host.page.screenshot({
    path: `/tmp/shots/booking-host-${info.project.name}.png`,
    fullPage: true,
  });
  const path = (await host.page.getByRole("link", { name: "See it" }).getAttribute("href"))!;
  await host.page.goto(path);
  await expect(host.page.getByText("This is what others see.")).toBeVisible();
  await expect(host.page.getByRole("button", { name: /^Book / })).toHaveCount(0);

  // Two people press at the same moment: one gets it.
  const [one, two] = await Promise.all([pick(ada.page, path), pick(bo.page, path)]);
  expect(one).toBe(two);
  await ada.page.getByLabel("What is it about? (optional)").fill("Which piano to buy");
  await ada.page.screenshot({ path: `/tmp/shots/booking-${info.project.name}.png` });
  await Promise.all([
    ada.page.getByRole("button", { name: /^Book / }).click(),
    bo.page.getByRole("button", { name: /^Book / }).click(),
  ]);
  const faster = ada.page.getByText("Someone was faster. Please choose another time.");
  await expect(async () => {
    const won = /\/meetings\//.test(ada.page.url()) || (await faster.isVisible());
    expect(won).toBe(true);
  }).toPass();
  const first = /\/meetings\//.test(ada.page.url());
  const [winner, loser] = first ? [ada, bo] : [bo, ada];
  await expect(
    loser.page.getByText("Someone was faster. Please choose another time."),
  ).toBeVisible();
  await expect(winner.page.getByRole("heading", { level: 1, name: /^Piano advice/ })).toBeVisible();
  const rows = await sql<{ n: number }>(
    `SELECT count(*)::int AS n FROM meeting m JOIN "user" u ON u.id = m."hostId" WHERE u.email = $1`,
    [host.email],
  );
  expect(rows[0]!.n).toBe(1);

  // The host hears of it.
  await host.page.goto("/notifications");
  await host.page.getByRole("link", { name: /booked a time with you/ }).click();
  await expect(host.page.getByRole("heading", { level: 1, name: /^Piano advice/ })).toBeVisible();
  if (first) await expect(host.page.getByText("Which piano to buy")).toBeVisible();

  // The winner cannot come after all: the time is free again.
  await sql(
    `INSERT INTO meeting_absence ("inviteId", day)
     SELECT i.id, '' FROM meeting_invite i WHERE i.email = $1`,
    [winner.email],
  );
  expect(await pick(loser.page, path)).toBe(one);

  // A new link closes the old one.
  await host.page.goto("/meetings/booking");
  await host.page.getByRole("button", { name: "Make a new link" }).click();
  await host.page.getByRole("dialog").getByRole("button", { name: "Make a new link" }).click();
  await expect(host.page.getByRole("link", { name: "See it" })).not.toHaveAttribute("href", path);
  expect((await loser.page.goto(path))?.status()).toBe(404);
});

test("a booking page is not a way around a block or to a child", async ({ browser }) => {
  const [host, child, blocked] = await Promise.all([
    person(browser, "bookowner", "Olga Owner"),
    person(browser, "bookchild", "Cam Child", 2011),
    person(browser, "bookblocked", "Bea Blocked"),
  ]);
  await host.page.goto("/meetings/booking");
  await host.page.getByRole("button", { name: "Make the page" }).click();
  const path = (await host.page.getByRole("link", { name: "See it" }).getAttribute("href"))!;
  expect((await blocked.page.goto(path))?.status()).toBe(200);
  await sql(
    `INSERT INTO user_block ("blockerId", "blockedId")
     SELECT a.id, b.id FROM "user" a, "user" b WHERE a.email = $1 AND b.email = $2`,
    [host.email, blocked.email],
  );
  // The page was open before the block: pressing Book now books nothing.
  await blocked.page
    .locator("label")
    .filter({ has: blocked.page.locator("input[name=at]") })
    .first()
    .click();
  await blocked.page.getByRole("button", { name: /^Book / }).click();
  await expect(blocked.page.getByText("This page is closed now.")).toBeVisible();
  expect((await blocked.page.goto(path))?.status()).toBe(404);
  // No shared class: out of reach, and no page of their own.
  expect((await child.page.goto(path))?.status()).toBe(404);
  await child.page.goto("/meetings/booking");
  await expect(child.page).toHaveURL(/\/meetings$/);
  await expect(child.page.getByRole("link", { name: "Let others book time with you" })).toHaveCount(
    0,
  );
});

test("a meeting repeats on chosen days until a date", async ({ browser }) => {
  const { page } = await person(browser, "repeats", "Rae Repeat");
  await page.goto("/meetings/new");
  await page.getByLabel("Title").fill("Choir");
  await page.getByLabel("Date", { exact: true }).fill("2028-05-01");
  await page.getByLabel("Repeat", { exact: true }).selectOption("days");
  await page.getByRole("checkbox", { name: "Monday" }).check({ force: true });
  await page.getByRole("checkbox", { name: "Thursday" }).check({ force: true });
  await page.getByLabel("Until (optional)").fill("2028-05-31");
  await page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.getByText(/Monday.*Thursday/).first()).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).first().click();
  await expect(page.getByLabel("Repeat", { exact: true })).toHaveValue("days");
  await expect(page.getByLabel("Until (optional)")).toHaveValue("2028-05-31");
  await page.getByLabel("Repeat", { exact: true }).selectOption("biweekly");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText(/every 2 weeks/i).first()).toBeVisible();
});
