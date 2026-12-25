import { expect, type Browser, type Page } from "@playwright/test";
import { finishWelcome, latestCode, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// The connection goes at the worst moment (D-071): the server has it, and its answer never comes.

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

/** The next thing sent arrives, and nobody hears that it did. */
async function loseNextAnswer(page: Page) {
  let done = false;
  await page.route("**/*", async (route) => {
    if (done || route.request().method() !== "POST" || !route.request().headers()["next-action"])
      return route.fallback();
    done = true;
    await route.fetch();
    await route.abort("connectionreset");
  });
  return () => expect.poll(() => done).toBe(true);
}

test("sent again after a lost answer is not sent twice", async ({ browser }) => {
  test.setTimeout(90_000);
  const [{ page: t }, { page: s }] = await Promise.all([
    person(browser, "Tara Teacher"),
    person(browser, "Stan Student"),
  ]);
  await t.goto("/classes/new");
  await t.getByLabel("Class name").fill("Geography");
  await t.getByRole("button", { name: "Create class" }).click();
  await expect(t.getByRole("heading", { level: 1, name: "Geography" })).toBeVisible();
  const classUrl = t.url();
  const code = (await t.getByTestId("class-code").textContent())!.trim();
  await s.goto(`/classes/join/${code}`);
  await s.getByRole("button", { name: "Join class" }).click();
  await expect(s).toHaveURL(/\/classes\/[0-9a-f-]{36}$/);

  // A post to the class.
  await t.goto(classUrl);
  const words = "Bring an atlas on Monday";
  await t.getByLabel("Share something with your class").fill(words);
  let lost = await loseNextAnswer(t);
  await t.getByRole("button", { name: "Post", exact: true }).click();
  await lost();
  await expect(t.getByText(/Not sent\. Check your connection/)).toBeVisible();
  await t.waitForTimeout(800);
  await t.getByRole("button", { name: "Post", exact: true }).click();
  await expect(t.getByText("Posted.")).toBeVisible();
  await t.reload();
  await expect(t.getByRole("main").getByText(words)).toHaveCount(1);
  await s.goto("/notifications");
  await expect(s.getByText("Tara Teacher posted in Geography")).toHaveCount(1);

  // A meeting.
  await t.goto("/meetings/new");
  await t.getByLabel("Title").fill("Field trip");
  await t.getByLabel("Date").fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  lost = await loseNextAnswer(t);
  await t.getByRole("button", { name: "Schedule meeting" }).click();
  await lost();
  await expect(t.getByText(/Not sent\. Check your connection/)).toBeVisible();
  await t.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(t.getByRole("heading", { level: 1, name: "Field trip" })).toBeVisible();
  await t.goto("/meetings");
  await expect(t.getByRole("main").getByText("Field trip", { exact: true })).toHaveCount(1);
});

test("a kept address keeps its last letter, and a key held down removes nobody", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const { page: p } = await person(browser, "Joseph Forms");
  await p.goto("/meetings/new");
  await p.getByLabel("Title").fill("Sunday call");
  await p.getByLabel("Invite people").pressSequentially("bob@example.com");
  await p.reload();
  await expect(p.getByText("We kept what you wrote.")).toBeVisible();
  await expect(p.getByRole("button", { name: "Remove bob@example.com" })).toBeVisible();

  // A time from the calendar that was changed by hand stays changed.
  const day = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
  await p.goto(`/meetings/new?date=${day}&time=09:00`);
  await expect(p.getByLabel("Start time")).toHaveValue("09:00");
  await p.getByLabel("Start time").fill("10:30");
  await p.reload();
  await expect(p.getByLabel("Start time")).toHaveValue("10:30");
  // Chosen anew, it is what was chosen.
  await p.goto("/calendar");
  await p.goto(`/meetings/new?date=${day}&time=09:00`);
  await expect(p.getByLabel("Start time")).toHaveValue("09:00");

  await p.goto("/classes/new");
  await p.getByLabel("Class name").fill("Botany");
  await p.getByRole("button", { name: "Create class" }).click();
  await expect(p.getByRole("heading", { level: 1, name: "Botany" })).toBeVisible();
  await p.getByLabel("Share something with your class").fill("Hello");
  await p.getByRole("button", { name: "Post", exact: true }).click();
  const bin = p.getByRole("button", { name: "Delete post" });
  await bin.focus();
  await p.keyboard.down("Enter");
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.getByRole("button", { name: "Keep it" })).toBeFocused();
  await p.keyboard.down("Enter");
  await p.keyboard.up("Enter");
  await expect(p.getByRole("main").getByText("Hello", { exact: true })).toBeVisible();
});

test("a right code still signs in when the answer to it is lost", async ({ page }) => {
  await page.goto("/sign-in");
  const email = testEmail("lostcode");
  await page.getByLabel("Email").fill(email);
  const started = Date.now() - 1000;
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const code = await latestCode(email, started);
  let lost = false;
  await page.route("**/api/auth/sign-in/email-otp", async (route) => {
    if (lost) return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort("connectionreset");
  });
  await page.getByLabel("Digit 1").pressSequentially(code);
  await expect(page.getByRole("heading", { name: "What should we call you?" })).toBeVisible({
    timeout: 15_000,
  });
  expect(lost).toBe(true);
});
