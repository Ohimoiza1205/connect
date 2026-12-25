import { expect } from "@playwright/test";
import { databaseUrl, finishWelcome, openPeople, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Phase 08 exit check: a 10-person call stays up and each person joins in under 3 seconds.
// Heavy on CPU, so it only runs when asked: LOAD_TEST=1 npm run test:e2e -- load.spec.ts
databaseUrl();
test.skip(!process.env.LOAD_TEST || !process.env.LIVEKIT_URL, "set LOAD_TEST=1 to run");

test.use({ actionTimeout: 15_000 });

test("ten people join one call", async ({ browser }) => {
  test.setTimeout(240_000);
  const hostCtx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("loadhost"));
  await finishWelcome(host, "Lee Load", 4, 1980);
  await expect(host).toHaveURL(/\/home$/);
  // Lobby off, so guests join directly.
  await host.goto("/meetings/new");
  await host.getByLabel("Title").fill("Load check");
  await host.getByText("Security", { exact: true }).click();
  await host.getByRole("radio", { name: /Nobody/ }).check();
  await host.getByRole("button", { name: "Schedule meeting" }).click();
  const code = (await host.locator("text=/^Code: /").textContent())!.match(
    /[a-z]{3}-[a-z]{4}-[a-z]{3}/,
  )![0];
  await host.goto(`/m/${code}`);
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const timings: number[] = [];
  const pages = [];
  for (let i = 1; i <= 9; i++) {
    const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
    const page = await ctx.newPage();
    await page.goto(`/m/${code}`);
    await page.getByLabel("Your name").fill(`Person ${i}`);
    const started = Date.now();
    await page.getByRole("button", { name: "Join now" }).click();
    await expect(page.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
    timings.push(Date.now() - started);
    pages.push(page);
  }
  await expect(host.getByRole("main", { name: "Video" }).locator("video")).toHaveCount(10, {
    timeout: 30_000,
  });
  // Stay together for 30 seconds and check nobody dropped.
  await host.waitForTimeout(30_000);
  await expect(host.getByText("People", { exact: true })).toBeVisible();
  await openPeople(host);
  await expect(host.getByRole("heading", { name: "People (10)" })).toBeVisible();
  console.log(`join times ms: ${timings.join(", ")}; max ${Math.max(...timings)}`);
  expect(Math.max(...timings)).toBeLessThan(3000);
});
