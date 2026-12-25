import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { Client } from "pg";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import { withOwnApp } from "./own-app";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// D-050: reports are read and decided as cases, in one place, and a decision can be taken back.
test.describe.configure({ timeout: 120_000 });

/** The database of the copy of the app that a test uses. */
let database = databaseUrl();

async function sql<T>(query: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: database });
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
  browser,
  request,
}, info) => {
  await withOwnApp(request, info.project.name === "phone" ? 3195 : 3196, async (own) => {
    database = own.database;
    const open = async () =>
      (
        await browser.newContext({
          baseURL: own.url,
          extraHTTPHeaders: { "x-forwarded-for": randomIp() },
        })
      ).newPage();
    const [page, mean] = await Promise.all([open(), open()]);
    const mark = randomUUID().slice(0, 6);
    const meanEmail = testEmail("mean");
    await signIn(mean, meanEmail, database);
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

    await joinFromInvite(
      page,
      await ownerInvitePath(testEmail("cases"), "owner", database),
      "Olu Owner",
    );
    await expect(page.getByRole("row", { name: /^Urgent: .*reported/ })).toBeVisible();
    await expect(page.getByText(/Read the urgent ones first/)).toBeVisible();
    await page.getByRole("link", { name: "Read and decide" }).click();

    // One case for the person, with both reports, before the older one that is only spam.
    const mel = page.getByRole("article", { name: `Mel Mean ${mark}` });
    await expect(mel.getByText("2 reports from 2 people")).toBeVisible();
    await expect(mel.getByText("Please make it stop")).toBeVisible();
    await expect(mel.getByText("Under 18")).toBeVisible();
    const names = await page.getByRole("article").getByRole("heading").allTextContents();
    expect(names.indexOf(`Mel Mean ${mark}`)).toBeLessThan(names.indexOf(`Oz Other ${mark}`));
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);

    // Pausing here signs the person out, and the case stays with its answer.
    await mel.getByLabel("What did you decide, and why?").fill("Bullying a child");
    await mel.getByRole("button", { name: `Pause Mel Mean ${mark}` }).click();
    await expect(mel.getByText("Decided: the account is paused.")).toBeVisible();
    await expect(mel.getByText("Bullying a child")).toBeVisible();
    await expect(mel.getByText("Please make it stop")).toBeVisible();
    await mean.goto("/home");
    await expect(mean).toHaveURL(/\/sign-in/);

    // Paused by mistake: one press lets the person back in and opens the reports again.
    await mel.getByRole("button", { name: /^Undo: let Mel Mean/ }).click();
    await expect(page.getByText(/^The account is not paused any more\./)).toBeVisible();
    const status = async () =>
      (await sql<{ status: string }>(`SELECT status FROM "user" WHERE id = $1`, [meanId]))[0]!
        .status;
    expect(await status()).toBe("active");
    await mel.getByLabel("What did you decide, and why?").fill("No, it is bullying");
    await mel.getByRole("button", { name: `Pause Mel Mean ${mark}` }).click();
    await expect(mel.getByText("Decided: the account is paused.")).toBeVisible();

    // A new report about someone already paused can be closed without calling it "no action".
    await report(adult, meanId, "other", `And once more ${mark}`);
    await page.reload();
    const fresh = page.getByRole("article").filter({ hasText: `And once more ${mark}` });
    await expect(fresh.getByText("paused after reports before")).toHaveCount(0);
    await expect(fresh.getByRole("button", { name: "Keep paused" })).toBeVisible();
    // Kept paused because of the second report: undoing the first one must not let the person in.
    await fresh.getByLabel("What did you decide, and why?").fill("Much worse");
    await fresh.getByRole("button", { name: "Keep paused" }).click();
    await expect(fresh.getByText("Decided: the account stays paused.")).toBeVisible();
    await expect(fresh.getByRole("button", { name: /^Undo/ })).toHaveCount(0);
    const first = page.getByRole("article").filter({ hasText: "Please make it stop" });
    await first.getByRole("button", { name: /^Undo: let/ }).click();
    await expect(first.getByText(/^You later decided to keep them paused/)).toBeVisible();
    expect(await status()).toBe("suspended");
    await fresh.getByRole("button", { name: "Take back this decision" }).click();

    // Closing it can end the pause, and says so. It never says "no action" about a paused account.
    await expect(fresh.getByRole("button", { name: "No action needed" })).toHaveCount(0);
    await fresh.getByLabel("What did you decide, and why?").fill("They made up");
    await fresh.getByRole("button", { name: /^Close and let Mel Mean .* back in$/ }).click();
    await expect(fresh.getByText("Decided: let back in.")).toBeVisible();
    await expect(first.getByText(/It is not paused any more\./)).toBeVisible();
    expect(await status()).toBe("active");
    // The wrong one of two buttons: undo puts the pause back.
    await fresh.getByRole("button", { name: /^Undo: pause/ }).click();
    await expect(page.getByText(/^The account is paused again\./)).toBeVisible();
    expect(await status()).toBe("suspended");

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
    const times = (action: string) => log.filter((l) => l.action === action).length;
    expect({
      decided: times("admin_decided_reports"),
      reopened: times("admin_reopened_reports"),
      paused: times("admin_suspended_user"),
      letIn: times("admin_reactivated_user"),
    }).toEqual({ decided: 5, reopened: 4, paused: 4, letIn: 2 });
  });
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
    // The shortcut works as soon as the page does.
    await expect(async () => {
      await page.keyboard.press("/");
      await expect(page.getByRole("searchbox", { name: "Find a person" })).toBeFocused({
        timeout: 300,
      });
    }).toPass();
    await page.getByRole("searchbox", { name: "Find a person" }).fill("");
    await page.keyboard.type("nobody-has-this-name");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/admin\/users\?q=nobody-has-this-name$/);
    await expect(page.getByText(/^Nobody matches "nobody-has-this-name"/)).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "People" }),
    ).toHaveAttribute("aria-current", "page");
  }
});

test("many reports stay readable: a few for each person, ten people on a page", async ({
  browser,
  request,
}) => {
  test.skip(test.info().project.name === "phone", "the rules do not depend on the screen");
  await withOwnApp(request, 3194, async ({ url, database, db }) => {
    await db.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", status, "isMinor", "createdAt", "updatedAt")
       SELECT 'p' || i, 'Person ' || i, 'p' || i || '@example.com', true, 'active', i = 20, now(), now()
       FROM generate_series(1, 20) i`,
    );
    await db.query(
      `INSERT INTO user_report (id, "reporterId", "targetId", reason, details, status, "createdAt")
       SELECT gen_random_uuid(), 'p20', 'p' || i, 'spam', 'About ' || i, 'open', now() - i * interval '1 minute'
       FROM generate_series(1, 12) i`,
    );
    // Four people say nothing more about the first person, before the child who does.
    await db.query(
      `INSERT INTO user_report (id, "reporterId", "targetId", reason, status, "createdAt")
       SELECT gen_random_uuid(), 'p' || i, 'p12', 'spam', 'open', now() - i * interval '1 hour'
       FROM generate_series(13, 16) i`,
    );
    const page = await (
      await browser.newContext({
        baseURL: url,
        extraHTTPHeaders: { "x-forwarded-for": randomIp() },
      })
    ).newPage();
    await joinFromInvite(
      page,
      await ownerInvitePath(testEmail("many"), "owner", database),
      "Olu Owner",
    );
    await page.goto("/admin/reports");
    await expect(page.getByRole("article")).toHaveCount(10);
    const most = page.getByRole("article", { name: "Person 12" });
    await expect(most.getByText("5 reports from 5 people")).toBeVisible();
    // The child's report is never the one that is folded away.
    await expect(most.getByText("About 12")).toBeVisible();
    await expect(most.getByRole("link", { name: "Person 16" })).toBeVisible();
    await expect(most.getByRole("link", { name: "Person 13" })).toBeHidden();
    await most.getByText("2 more reports").click();
    await expect(most.getByRole("link", { name: "Person 13" })).toBeVisible();
    await page.getByRole("link", { name: "Next" }).click();
    await expect(page.getByText("Page 2 of 2")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(2);
  });
});
