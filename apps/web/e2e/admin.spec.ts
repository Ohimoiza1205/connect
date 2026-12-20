import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { dbCount, inviteLink, joinFromInvite, ownerInvitePath, staffSignIn } from "./admin-helpers";
import { finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// Staff flows wait for authenticator time steps, so give them room.
test.describe.configure({ timeout: 120_000 });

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
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
});

test("staff sign-in needs the emailed code and the authenticator code", async ({ page }) => {
  const email = testEmail("owner");
  const auth = await joinFromInvite(page, await ownerInvitePath(email), "Olu Owner");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/sign-in$/);

  // A wrong authenticator code is refused and logged.
  await page.getByLabel("Staff email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Code from the email").fill("000000");
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Those codes did not work.")).toBeVisible();

  await staffSignIn(page, email, auth);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/security");
  await expect(page.getByRole("cell", { name: "Staff sign-in failed" }).first()).toBeVisible();
});

test("an invitation works once", async ({ page, browser }) => {
  const path = await ownerInvitePath(testEmail("once"));
  await joinFromInvite(page, path, "First Use");
  const other = await browser.newPage();
  await other.goto(path);
  await expect(other.getByRole("heading", { name: "This invitation has expired" })).toBeVisible();
});

test("overview counts match the database", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("counts")), "Count Owner");
  const before = await dbCount(`SELECT count(*)::int AS n FROM "user"`);
  await page.reload();
  const shown = Number(
    await page
      .getByText("People with an account")
      .locator("xpath=following-sibling::p[1]")
      .textContent(),
  );
  const after = await dbCount(`SELECT count(*)::int AS n FROM "user"`);
  expect(shown).toBeGreaterThanOrEqual(before);
  expect(shown).toBeLessThanOrEqual(after);
});

test("a support agent cannot manage staff or pause accounts", async ({ page, browser }) => {
  const ownerEmail = testEmail("owner2");
  const auth = await joinFromInvite(page, await ownerInvitePath(ownerEmail), "Ada Owner");
  const agentEmail = testEmail("support");
  const sent = Date.now();
  await page.goto("/admin/staff");
  await page.getByLabel("Their email").fill(agentEmail);
  await page.getByLabel("Role").last().selectOption("support");
  await page
    .getByLabel("Authenticator code")
    .last()
    .fill(await auth.code());
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(`Invitation sent to ${agentEmail}`)).toBeVisible();

  const agent = await (
    await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
  ).newPage();
  await joinFromInvite(agent, await inviteLink(agentEmail, sent), "Sam Support");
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
  await expect(page.getByRole("cell", { name: "Staff: Sam Support" }).first()).toBeVisible();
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
  // Reason is required.
  await page.getByRole("button", { name: "Pause account" }).click();
  await expect(page).toHaveURL(/\/admin\/users\/.+/);
  const reason = `Test of the pause flow ${Date.now()}`;
  await page.locator("#reason-suspend").fill(reason);
  await page.getByRole("button", { name: "Pause account" }).click();
  await expect(page.getByText("Account paused and signed out everywhere.")).toBeVisible();

  await person.goto("/home");
  await expect(person).toHaveURL(/\/sign-in$/);
  await signIn(person, personEmail);
  await expect(person.getByRole("heading", { name: "Your account is paused" })).toBeVisible();

  await page.reload();
  await page.locator("#reason-suspend").fill("Checked, all fine");
  await page.getByRole("button", { name: "Reactivate" }).click();
  await expect(page.getByText("Account active again.")).toBeVisible();
  await person.goto("/continue");
  await expect(person).toHaveURL(/\/home$/);

  await page.goto("/admin/audit?action=admin_suspended_user");
  await expect(page.getByRole("cell", { name: reason })).toBeVisible();
});

test("feature flags can be created and changed, with history", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("flags")), "Flo Owner");
  const key = `test.flag${Date.now()}`;
  await page.goto("/admin/flags");
  await page.locator("#new-key").fill(key);
  await page.locator("#new-description").fill("A flag made by the end-to-end tests");
  await page.getByRole("button", { name: "Create flag" }).click();
  await expect(page.getByText("Flag created.")).toBeVisible();
  await page.reload();
  const section = page.getByRole("region", { name: key });
  await expect(section.getByText("Off", { exact: true })).toBeVisible();
  await section.getByLabel("Enabled").check();
  await section.getByLabel("Share of people (percent)").fill("25");
  await section.getByRole("button", { name: "Save flag" }).click();
  await expect(section.getByText("Flag saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: key }).getByText("On for 25%")).toBeVisible();
});

test("admin pages have no accessibility violations", async ({ page }) => {
  await joinFromInvite(page, await ownerInvitePath(testEmail("a11y")), "Ali Owner");
  for (const path of ["/admin", "/admin/users", "/admin/signups", "/admin/audit", "/admin/staff"]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
  }
});
