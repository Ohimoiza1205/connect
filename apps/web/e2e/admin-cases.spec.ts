import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// D-050: reports are read and decided as cases, in one place, and a decision can be taken back.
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

/** A person who only exists to send or receive reports. */
async function person(name: string, minor = false): Promise<string> {
  const id = `case-${randomUUID()}`;
  await sql(
    `INSERT INTO "user" (id, name, email, "emailVerified", status, "isMinor", "onboardedAt", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, true, 'active', $4, now(), now(), now())`,
    [id, name, `${id}@example.com`, minor],
  );
  return id;
}

const report = (from: string, about: string, reason: string, details: string | null) =>
  sql(
    `INSERT INTO user_report (id, "reporterId", "targetId", reason, details, status, "createdAt")
     VALUES ($1, $2, $3, $4, $5, 'open', now() AT TIME ZONE 'UTC')`,
    [randomUUID(), from, about, reason, details],
  );

test("a report is decided where it is read, stays in view, and can be taken back", async ({
  page,
  browser,
}) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  const mark = randomUUID().slice(0, 6);
  const meanEmail = testEmail("mean");
  const mean = await (
    await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
  ).newPage();
  await signIn(mean, meanEmail);
  await finishWelcome(mean, `Mel Mean ${mark}`, 4, 1980);
  await expect(mean).toHaveURL(/\/home$/);
  const [{ id: meanId }] = (await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [
    meanEmail,
  ])) as [{ id: string }];
  const child = await person(`Kit Child ${mark}`, true);
  const adult = await person(`Ana Adult ${mark}`);
  const other = await person(`Oz Other ${mark}`);
  await report(adult, other, "spam", `Same link again ${mark}`);
  await report(adult, meanId, "harassment", "Rude every day");
  await report(child, meanId, "harassment", "Please make it stop");

  await joinFromInvite(page, await ownerInvitePath(testEmail("cases")), "Olu Owner");
  await expect(page.getByRole("heading", { name: /reported$/ })).toBeVisible();
  await expect(page.getByText(/A child sent one of the reports/)).toBeVisible();
  await page.getByRole("link", { name: "Read and decide" }).click();

  // One case for the person, with both reports, before the older one that is only spam.
  const mel = page.getByRole("article", { name: `Mel Mean ${mark}` });
  await expect(mel.getByText("2 reports from 2 people")).toBeVisible();
  await expect(mel.getByText("Please make it stop")).toBeVisible();
  await expect(mel.getByText("Under 18")).toBeVisible();
  const names = await page.getByRole("article").getByRole("heading").allTextContents();
  expect(names.indexOf(`Mel Mean ${mark}`)).toBeLessThan(names.indexOf(`Oz Other ${mark}`));
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  // Pausing here signs the person out, and the case stays with its answer.
  await mel.getByLabel("What did you decide, and why?").fill("Bullying a child");
  await mel.getByRole("button", { name: `Pause Mel Mean ${mark}` }).click();
  await expect(mel.getByText("Decided: the account is paused.")).toBeVisible();
  await expect(mel.getByText("Bullying a child")).toBeVisible();
  await expect(mel.getByText("Please make it stop")).toBeVisible();
  await mean.goto("/home");
  await expect(mean).toHaveURL(/\/sign-in/);

  // A new report about someone already paused can be closed without calling it "no action".
  await report(adult, meanId, "other", `And once more ${mark}`);
  await page.reload();
  const fresh = page.getByRole("article").filter({ hasText: `And once more ${mark}` });
  await expect(fresh.getByText("paused after reports before")).toHaveCount(0);
  await expect(fresh.getByRole("button", { name: "Keep paused" })).toBeVisible();

  // Wrong button: take it back.
  const oz = page.getByRole("article", { name: `Oz Other ${mark}` });
  await oz.getByLabel("What did you decide, and why?").fill("Looks harmless");
  await oz.getByRole("button", { name: "No action needed" }).click();
  await expect(oz.getByText("Closed without action.")).toBeVisible();
  await oz.getByRole("button", { name: "Take back this decision" }).click();
  await expect(oz.getByRole("button", { name: `Pause Oz Other ${mark}` })).toBeVisible();

  // Deleting the account it is about does not delete what was reported.
  await sql(`DELETE FROM "user" WHERE id = $1`, [other]);
  await page.reload();
  const gone = page
    .getByRole("article")
    .filter({ hasText: `Same link again ${mark}` })
    .first();
  await expect(gone.getByRole("heading", { name: "Deleted account" })).toBeVisible();
  await expect(gone.getByRole("button", { name: /^Pause/ })).toHaveCount(0);

  const log = await sql<{ action: string }>(
    `SELECT action FROM audit_event WHERE "targetId" = ANY($1) AND "actorKind" = 'staff'`,
    [[meanId, other]],
  );
  expect(log.map((l) => l.action).sort()).toEqual([
    "admin_decided_reports",
    "admin_decided_reports",
    "admin_reopened_reports",
    "admin_suspended_user",
  ]);
});

test("the menu, the search and the page all work from the keyboard and on a phone", async ({
  page,
}, info) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await joinFromInvite(page, await ownerInvitePath(testEmail("nav")), "Nav Owner");
  if (info.project.name === "phone") {
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Admin menu" });
    await menu.getByRole("link", { name: "Security" }).click();
    await expect(page).toHaveURL(/\/admin\/security$/);
    await expect(menu).toBeHidden();
    for (const path of ["/admin", "/admin/users", "/admin/audit", "/admin/operations"]) {
      await page.goto(path);
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(wide, `${path} scrolls sideways`).toBe(0);
    }
  } else {
    await page.keyboard.press("/");
    await page.keyboard.type("nobody-has-this-name");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/admin\/users\?q=nobody-has-this-name$/);
    await expect(page.getByText(/^0 people matching/)).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "People" }),
    ).toHaveAttribute("aria-current", "page");
  }
});
