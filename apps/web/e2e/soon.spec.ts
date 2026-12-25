import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page } from "@playwright/test";
import { finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// Never late: the button that is there on every page when a meeting is about to begin (D-069).

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

const button = (p: Page, name: RegExp) =>
  p.getByRole("status").getByRole("link", { name }).filter({ visible: true });

test("a meeting that is about to begin is one press away on every page, without its name", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const [host, guest] = await Promise.all([
    person(browser, "Hugo Host"),
    person(browser, "Gina Guest"),
  ]);
  await host.page.goto("/meetings/new");
  await host.page.getByLabel("Title").fill("Parents of Leo");
  await host.page.getByLabel("Invite people").fill(guest.email);
  await host.page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(host.page.getByRole("heading", { level: 1 })).toHaveText("Parents of Leo");
  const id = new URL(host.page.url()).pathname.split("/").at(-1)!;
  const begin = (minutes: number) =>
    sql(`UPDATE meeting SET "startsAt" = now() + $2 * interval '1 minute' WHERE id = $1`, [
      id,
      minutes,
    ]);

  await begin(40);
  await guest.page.goto("/calendar");
  await expect(guest.page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(button(guest.page, /Join|Start/)).toHaveCount(0);

  await begin(8);
  await guest.page.goto("/boards");
  const said = await (await guest.page.request.get("/api/me/next")).text();
  expect(said).not.toContain("Leo");
  expect(said).not.toContain("Hugo");
  await expect(button(guest.page, /^Join/)).toBeVisible();
  await expect(guest.page.getByRole("status").filter({ hasText: "Leo" })).toHaveCount(0);
  const axe = await new AxeBuilder({ page: guest.page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  // Home says it in full already, and the host starts what others join.
  await guest.page.goto("/home");
  await expect(guest.page.getByRole("heading", { name: "Parents of Leo" })).toBeVisible();
  await expect(button(guest.page, /Join/)).toHaveCount(0);
  await host.page.goto("/messages");
  await expect(button(host.page, /^Start/)).toBeVisible();

  // Someone who said that they cannot come is not asked again.
  await guest.page.goto(`/meetings/${id}`);
  await expect(button(guest.page, /^Join/)).toBeVisible();
  await guest.page.getByRole("button", { name: "I can't come" }).click();
  await expect(guest.page.getByText("You said you can't come.")).toBeVisible();
  await guest.page.goto("/boards");
  await expect(guest.page.getByRole("heading", { level: 1 })).toBeVisible();
  await guest.page.waitForTimeout(1000);
  await expect(button(guest.page, /Join/)).toHaveCount(0);

  // The button leads to the meeting.
  await button(host.page, /^Start/).click();
  await expect(host.page).toHaveURL(/\/m\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
});
