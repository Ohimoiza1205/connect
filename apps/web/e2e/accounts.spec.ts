import { expect } from "@playwright/test";
import {
  finishWelcome,
  signOut,
  forgetCodeEmails,
  latestCode,
  latestEmail,
  randomIp,
  signIn,
  testEmail,
} from "./helpers";
import { test } from "./test";

// A fresh client address per test, so per-IP rate limits never leak between tests.
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
});

const now = new Date();
const thisYear = now.getUTCFullYear();
const thisMonth = now.getUTCMonth() + 1;

test("a new adult signs up with an email code and lands on Home", async ({ page }) => {
  const email = testEmail("adult");
  await signIn(page, email);
  await finishWelcome(page, "Ada Obi", 5, 1990);
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: "Welcome, Ada" })).toBeVisible();

  // Consent was recorded with the policy versions (ACC-10).
  await page.goto("/settings/privacy");
  await expect(page.getByRole("link", { name: "Terms of Service" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
});

test("the website leads to a sign-up screen, linked both ways with sign in (D-043)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Start free" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Sign in to Connect" })).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
});

test("a new person signs up and lands on the page they came for", async ({ page }) => {
  const email = testEmail("signup");
  await page.goto("/settings/privacy");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/sign-up\?next=/);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("Digit 1").pressSequentially(await latestCode(email));
  await finishWelcome(page, "Nia New", 4, 1991);
  await expect(page).toHaveURL(/\/settings\/privacy$/);
});

test("signing up with an email that already has an account signs in", async ({ page, context }) => {
  const email = testEmail("existing");
  await signIn(page, email);
  await finishWelcome(page, "Eli Existing", 2, 1980);
  await expect(page).toHaveURL(/\/home$/);
  await context.clearCookies();
  await forgetCodeEmails(email);
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  const started = Date.now() - 1000;
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Digit 1").pressSequentially(await latestCode(email, started));
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: "Welcome, Eli" })).toBeVisible();
});

test("a returning person goes straight to Home", async ({ page, context }) => {
  const email = testEmail("returning");
  await signIn(page, email);
  await finishWelcome(page, "Sam Bello", 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  await signOut(page);
  await expect(page).toHaveURL(/\/$/);
  await context.clearCookies();
  await signIn(page, email);
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: "Welcome, Sam" })).toBeVisible();
});

test("a wrong code is rejected and the boxes clear", async ({ page }) => {
  const email = testEmail("wrong");
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const code = await latestCode(email);
  const wrong = code === "000000" ? "111111" : "000000";
  await page.getByLabel("Digit 1").pressSequentially(wrong);
  await expect(page.getByText(/^That code isn't right\./)).toBeVisible();
  await expect(page.getByLabel("Digit 1")).toHaveValue("");
  await expect(page).toHaveURL(/\/sign-in(\?next=.*)?$/);
});

test("pasting a code fills every box", async ({ page }) => {
  const email = testEmail("paste");
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const code = await latestCode(email);
  await page.getByLabel("Digit 1").focus();
  await page.evaluate((c) => {
    const data = new DataTransfer();
    data.setData("text", c);
    document.activeElement?.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
    );
  }, code);
  await expect(page.getByRole("heading", { name: "What should we call you?" })).toBeVisible();
});

test("under 12: a friendly stop and nothing is kept", async ({ page }) => {
  const email = testEmail("child");
  await signIn(page, email);
  await finishWelcome(page, "Tiny Tester", 1, thisYear - 10);
  await expect(page).toHaveURL(/\/too-young$/);
  await expect(
    page.getByRole("heading", { name: "Connect is for people 12 and older" }),
  ).toBeVisible();
  // The session and account are gone: Home sends them to sign in.
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in(\?next=.*)?$/);
  // Signing in again starts from scratch, as a new person.
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "What should we call you?" })).toBeVisible();
  await expect(page.getByLabel("Your name")).toHaveValue("");
});

test("age 12: a parent approves before the account works", async ({ page, browser }) => {
  const email = testEmail("twelve");
  const parent = testEmail("parent");
  await signIn(page, email);
  await finishWelcome(page, "Kemi Ade", thisMonth, thisYear - 13);
  await expect(page.getByRole("heading", { name: "Let's ask a parent" })).toBeVisible();
  await page.getByLabel("Parent or guardian's email").fill(parent);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page).toHaveURL(/\/waiting$/);
  await expect(page.getByRole("heading", { name: /^Waiting for your parent/ })).toBeVisible();

  // Before approval the app is closed to them.
  await page.goto("/home");
  await expect(page).toHaveURL(/\/waiting$/);

  const mail = await latestEmail(parent, /^Your permission is needed on Connect$/);
  const link = /http\S+\/guardian\/\S+/.exec(mail.text)?.[0] ?? "";
  const parentPage = await (await browser.newContext()).newPage();
  await parentPage.goto(link);
  await expect(
    parentPage.getByRole("heading", { name: "May Kemi Ade use Connect?" }),
  ).toBeVisible();
  await parentPage.getByRole("button", { name: "Yes, I am their parent or guardian" }).click();
  await expect(
    parentPage.getByRole("heading", { name: "Thank you, your answer is saved" }),
  ).toBeVisible();

  // The link cannot be used twice.
  await parentPage.goto(link);
  await expect(
    parentPage.getByRole("heading", { name: "This link no longer works" }),
  ).toBeVisible();

  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Welcome, Kemi" })).toBeVisible();
});

test("signed-out visitors cannot open app pages", async ({ page }) => {
  for (const path of [
    "/home",
    "/settings",
    "/settings/security",
    "/settings/privacy",
    "/welcome",
    "/waiting",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/sign-in(\?next=.*)?$/);
  }
});

test("profile changes are saved", async ({ page }) => {
  await signIn(page, testEmail("profile"));
  await finishWelcome(page, "Old Name", 2, 1980);
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/settings/profile");
  await page.getByLabel("Name", { exact: true }).fill("New Name");
  await page.getByLabel("Time zone").selectOption("Africa/Lagos");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.getByLabel(/^Show short tips/).uncheck({ force: true });
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/^Show short tips/)).not.toBeChecked();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("New Name");
  await expect(page.getByLabel("Time zone")).toHaveValue("Africa/Lagos");
});

test("signing out another device ends that session", async ({ page, browser }) => {
  const email = testEmail("devices");
  await signIn(page, email);
  await finishWelcome(page, "Two Devices", 6, 1975);
  await expect(page).toHaveURL(/\/home$/);

  const other = await (
    await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
  ).newPage();
  await signIn(other, email);
  await expect(other).toHaveURL(/\/home$/);

  await page.goto("/settings/security");
  await expect(page.getByText("This device")).toBeVisible();
  await page.getByRole("button", { name: "Sign out everywhere else" }).click();
  await expect(page.getByRole("button", { name: "Sign out everywhere else" })).toHaveCount(0);

  await other.goto("/home");
  await expect(other).toHaveURL(/\/sign-in(\?next=.*)?$/);
});

test("deleting an account signs out and can be undone by signing in", async ({ page, context }) => {
  const email = testEmail("delete");
  await signIn(page, email);
  await finishWelcome(page, "Leaving Soon", 8, 1970);
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/settings/privacy");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.locator("#delete-error")).toContainText('Type "delete"');
  await page.getByLabel('Type "delete" to confirm').fill("delete");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("heading", { name: "Your account will be deleted" })).toBeVisible();
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in(\?next=.*)?$/);

  await context.clearCookies();
  await signIn(page, email);
  await expect(page).toHaveURL(/\/home$/);
  // They may come back through a link and never see Home.
  await page.goto("/messages");
  await expect(page.getByText("Your account is scheduled for deletion")).toBeVisible();
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(page.getByText("Your account is scheduled for deletion")).toHaveCount(0);
});

test("pages carry a nonce-based policy with no inline scripts allowed", async ({ page }) => {
  const response = await page.goto("/sign-in");
  const csp = response?.headers()["content-security-policy"] ?? "";
  const scripts = csp.split("; ").find((d) => d.startsWith("script-src")) ?? "";
  expect(scripts).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
  expect(scripts).not.toContain("unsafe-inline");
  // The page still works: the email field enables the Continue button through React.
  await page.getByLabel("Email").fill("someone@example.com");
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeEnabled();
});

test("signing in returns people to the page they asked for (F2)", async ({ page, context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  const email = testEmail("returnto");
  await signIn(page, email);
  await finishWelcome(page, "Rhea Return", 6, 1990);
  await expect(page).toHaveURL(/\/home$/);
  await context.clearCookies();
  await page.goto("/settings/privacy");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await forgetCodeEmails(email); // the resend limit is not what this test is about
  await page.getByLabel("Email").fill(email);
  const started = Date.now() - 1000;
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Digit 1").pressSequentially(await latestCode(email, started));
  await expect(page).toHaveURL(/\/settings\/privacy$/);
});

test("repeated wrong codes are stopped (SEC-03, SEC-07)", async ({ page, context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  const email = testEmail("bruteforce");
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const code = await latestCode(email);
  const wrong = code === "000000" ? "111111" : "000000";
  const stopped = page.getByText(/Too many (wrong )?tries/);
  for (let i = 0; i < 8 && !(await stopped.isVisible()); i++) {
    await page.getByLabel("Digit 1").pressSequentially(wrong);
    await expect(page.getByText(/That code isn't right|Too many (wrong )?tries/)).toBeVisible();
  }
  await expect(stopped).toBeVisible();
  // Even the right code no longer works for this attempt.
  await page.getByLabel("Digit 1").pressSequentially(code);
  await expect(page).toHaveURL(/\/sign-in/);
});

test("text size is chosen once and everything grows, on this device", async ({ page }) => {
  await signIn(page, testEmail("letters"));
  await finishWelcome(page, "Lara Large", 3, 1958);
  await expect(page).toHaveURL(/\/home$/);
  const size = () => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(await size()).toBe("16px");
  await page.goto("/settings/appearance");
  await page.getByText("Larger", { exact: true }).click();
  await expect.poll(size).toBe("20.8px");
  for (const url of ["/home", "/meetings", "/calendar", "/messages", "/settings", "/classes"]) {
    await page.goto(url);
    expect(await size()).toBe("20.8px");
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(wide, `${url} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});
