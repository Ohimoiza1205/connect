import { expect, type Page } from "@playwright/test";
import { test } from "./test";

/** The page is there, and its scripts only arrive when the test says so. */
async function slowly(page: Page, path: string) {
  let arrive = () => {};
  const scripts = new Promise<void>((done) => (arrive = done));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await scripts;
    await route.continue();
  });
  const visits: string[] = [];
  page.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) visits.push(r.url());
  });
  await page.goto(path, { waitUntil: "commit" });
  return { arrive, visits };
}

test("an account can be asked for before the page has finished loading", async ({ page }) => {
  const { arrive, visits } = await slowly(page, "/sign-up");
  const email = `early-${Date.now()}@example.com`;
  await page.getByLabel("Email").fill(email);
  const send = page.getByRole("button", { name: "Create account" });
  await send.click({ noWaitAfter: true });
  await expect(send).toHaveAttribute("data-early", "");
  await expect(page.getByLabel("Email")).toHaveValue(email);
  arrive();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  expect(visits).toHaveLength(1);
});

test("what was typed early is kept without anything being sent", async ({ page }) => {
  const { arrive } = await slowly(page, "/sign-in");
  await page.getByLabel("Email").fill("typed-early@example.com");
  arrive();
  await page.waitForFunction(
    () =>
      (window as Window & { __early?: { typed: Map<unknown, unknown> } }).__early?.typed.size === 0,
  );
  await page.waitForTimeout(500);
  await expect(page.getByLabel("Email")).toHaveValue("typed-early@example.com");
  await expect(page.getByRole("heading", { name: "Check your email" })).toHaveCount(0);
});

test("an early press is carried out once, and only the last one", async ({ page }) => {
  const { arrive } = await slowly(page, "/check");
  const start = page.getByRole("button", { name: "Start", exact: true });
  await expect(start).toBeVisible();
  await page.evaluate(() => {
    const w = window as Window & { asked?: number };
    w.asked = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      w.asked = (w.asked ?? 0) + 1;
      throw new DOMException("no", "NotFoundError");
    };
  });
  await start.click();
  await start.click();
  arrive();
  await expect(page.getByText("We found no camera or microphone")).toBeVisible();
  const asked = () => page.evaluate(() => (window as Window & { asked?: number }).asked);
  const first = await asked();
  await page.waitForTimeout(800);
  expect(await asked()).toBe(first);
  await expect(page.locator("[data-early]")).toHaveCount(0);
});

test("links work before the scripts arrive", async ({ page }) => {
  await slowly(page, "/help");
  await page.getByRole("contentinfo").getByRole("link", { name: "Security" }).click({
    noWaitAfter: true,
  });
  await expect(page).toHaveURL(/\/security/);
});

test("a meeting code can be sent before the scripts arrive", async ({ page }) => {
  await slowly(page, "/");
  const code = page.getByPlaceholder("Link or code").first();
  await code.fill("abc-defg-hjk");
  await code.press("Enter", { noWaitAfter: true });
  await expect(page).toHaveURL(/\/m\/abc-defg-hjk/);
});

test("a press counts when only its own part of the page is still on its way", async ({ page }) => {
  // The script with the sign-up form comes last; everything else is there and running.
  let arrive = () => {};
  const late = new Promise<void>((done) => (arrive = done));
  let held = 0;
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    const answer = await route.fetch();
    const body = await answer.text();
    if (body.includes("Create your account")) {
      held++;
      await late;
    }
    await route.fulfill({ response: answer, body });
  });
  const visits: string[] = [];
  page.on("request", (r) => {
    if (r.isNavigationRequest()) visits.push(r.url());
  });
  await page.goto("/sign-up", { waitUntil: "commit" });
  await expect.poll(() => held).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  await page.getByLabel("Email").fill(`gap-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Create account" }).click({ noWaitAfter: true });
  arrive();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  expect(visits).toHaveLength(1);
});

test("a box ticked early is really ticked", async ({ page }) => {
  const { arrive } = await slowly(page, "/help");
  await page.evaluate(() => {
    // Stands for any switch in the app: React hears a click, not a change.
    const box = document.createElement("input");
    box.type = "checkbox";
    box.id = "early-box";
    document.body.append(box);
  });
  await page.locator("#early-box").check();
  await page.evaluate(() => {
    const box = document.querySelector("#early-box")! as HTMLInputElement & { heard?: boolean };
    box.addEventListener("click", () => (box.heard = box.checked));
    Object.assign(box, { __reactProps$test: {} });
  });
  arrive();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (document.querySelector("#early-box") as HTMLInputElement & { heard?: boolean }).heard,
      ),
    )
    .toBe(true);
  await expect(page.locator("#early-box")).toBeChecked();
});
