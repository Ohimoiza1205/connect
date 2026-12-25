import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { dbCount, joinFromInvite, openAct, ownerInvitePath, staffSignIn } from "./admin-helpers";
import { finishWelcome, latestEmail, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Staff flows wait for authenticator time steps, so give them room.
test.describe.configure({ timeout: 120_000 });

/** Signing out is in the header on a computer and in the menu on a phone. */
async function signOut(page: Page) {
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Sign out" }).filter({ visible: true }).click();
}

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
});

test("Admin needs a staff account; a product account does not open it", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await signIn(page, testEmail("notstaff"));
  await finishWelcome(page, "Not Staff", 4, 1988);
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/admin\/sign-in\?next=%2Fadmin%2Fusers$/);
});

test("staff sign-in needs the emailed code and the authenticator code", async ({ page }) => {
  const email = testEmail("owner");
  const auth = await joinFromInvite(page, await ownerInvitePath(email), "Olu Owner");
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  await signOut(page);
  await expect(page).toHaveURL(/\/admin\/sign-in$/);

  // A wrong authenticator code is refused and logged.
  await page.getByLabel("Your Admin email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Code from the email").fill("000000");
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Those codes did not work.")).toBeVisible();

  await staffSignIn(page, email, auth);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/security");
  await expect(
    page.getByRole("cell", { name: "Failed to sign in to Admin" }).first(),
  ).toBeVisible();
});

test("an invitation works once", async ({ page, browser }) => {
  const path = await ownerInvitePath(testEmail("once"));
  await joinFromInvite(page, path, "First Use");
  const other = await browser.newPage();
  await other.goto(path);
  await expect(other.getByRole("heading", { name: "This invitation has expired" })).toBeVisible();
});

test("Today says how many accounts there really are", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("counts")), "Count Owner");
  const before = await dbCount(`SELECT count(*)::int AS n FROM "user"`);
  await page.reload();
  const link = await page.getByRole("link", { name: /^All [\d,]+ accounts?$/ }).textContent();
  const shown = Number(/[\d,]+/.exec(link!)![0].replaceAll(",", ""));
  const after = await dbCount(`SELECT count(*)::int AS n FROM "user"`);
  expect(shown).toBeGreaterThanOrEqual(before);
  expect(shown).toBeLessThanOrEqual(after);
});

test("Admin is owner-only: there is no way to invite staff", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("solo")), "Solo Owner");
  await page.goto("/admin/staff");
  await expect(page.getByText("Only the owner.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send invitation" })).toHaveCount(0);
});

test("roles are still enforced: a support account cannot manage staff", async ({
  page,
  browser,
}) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("owner2")), "Ada Owner");
  const agentEmail = testEmail("support");
  const agent = await (
    await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
  ).newPage();
  await joinFromInvite(agent, await ownerInvitePath(agentEmail, "support"), "Sam Support");
  // Support lands on People, and the menu has no Staff link.
  await expect(agent).toHaveURL(/\/admin\/users$/);
  await expect(agent.getByRole("link", { name: "Staff", exact: true })).toHaveCount(0);
  // Going there directly gives a 403, and the attempt is logged.
  const response = await agent.goto("/admin/staff");
  expect(response?.status()).toBe(403);
  await expect(agent.getByRole("heading", { name: "Your role can't open this" })).toBeVisible();
  const csv = await agent.request.get("/admin/audit/export");
  expect(csv.status()).toBe(403);

  await page.goto("/admin/audit?action=admin_access_denied");
  await expect(page.getByText("Staff: Sam Support").first()).toBeVisible();
});

test("pausing an account signs the person out; reactivating lets them back in", async ({
  page,
  browser,
}) => {
  const personEmail = testEmail("paused");
  const person = await (
    await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
  ).newPage();
  await signIn(person, personEmail);
  await finishWelcome(person, "Pat Paused", 9, 1979);
  await expect(person).toHaveURL(/\/home$/);

  await joinFromInvite(page, await ownerInvitePath(testEmail("owner3")), "Tess Owner");
  await page.goto(`/admin/users?q=${encodeURIComponent(personEmail)}`);
  await page.getByRole("link", { name: "Pat Paused" }).click();
  await openAct(page, "Pause the account");
  // Reason is required.
  await page.getByRole("button", { name: "Pause account" }).click();
  await expect(page).toHaveURL(/\/admin\/users\/.+/);
  const started = Date.now();
  const reason = `Test of the pause flow ${Date.now()}`;
  await page.locator("#reason-suspend").fill(reason);
  await page.getByRole("button", { name: "Pause account" }).click();
  await expect(page.getByText(/^Account paused and signed out everywhere\./)).toBeVisible();

  await person.goto("/home");
  await expect(person).toHaveURL(/\/sign-in(\?next=.*)?$/);
  await signIn(person, personEmail);
  await expect(person.getByRole("heading", { name: "Your account is paused" })).toBeVisible();

  // They hear about it, and never why.
  const told = await latestEmail(personEmail, /^Your Connect account is paused$/, started);
  expect(told.text).not.toContain(reason);

  await page.reload();
  await expect(page.getByText("Notice about the account")).toBeVisible();
  await openAct(page, "Let them back in");
  await page.locator("#reason-suspend").fill("Checked, all fine");
  await page.getByRole("button", { name: "End the pause" }).click();
  await expect(page.getByText(/^Account active again\./)).toBeVisible();
  await person.goto("/continue");
  await expect(person).toHaveURL(/\/home$/);

  await page.goto("/admin/audit?action=admin_suspended_user");
  await expect(page.getByText(reason)).toBeVisible();
});

test("admin pages have no accessibility violations", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("a11y")), "Ali Owner");
  for (const path of [
    "/admin",
    "/admin/users",
    "/admin/signups",
    "/admin/audit",
    "/admin/brakes",
  ]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
  }
});
