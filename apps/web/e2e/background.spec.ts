import { expect, type Page } from "@playwright/test";
import { callMenu, databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Backgrounds in a call (D-098): the room behind a person is never sent before the background is
// there, and a background that is too heavy for the device does not take the call down.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function startCall(page: Page) {
  await page.getByRole("button", { name: "New meeting" }).click();
  await page.getByRole("button", { name: "Start meeting" }).click();
  await expect(page.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
}

/** Everything that is given to a connection to be sent. */
async function countSent(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sent: string[] };
    w.sent = [];
    const note = (t: MediaStreamTrack | string | null | undefined) => {
      if (t && typeof t === "object" && t.kind === "video") w.sent.push(t.label);
    };
    const add = RTCPeerConnection.prototype.addTransceiver;
    RTCPeerConnection.prototype.addTransceiver = function (t, o) {
      note(t);
      return add.call(this, t, o);
    };
    const replace = RTCRtpSender.prototype.replaceTrack;
    RTCRtpSender.prototype.replaceTrack = function (t) {
      note(t);
      return replace.call(this, t);
    };
  });
}
/** The model runs without a graphics chip here, so on a busy machine it may really be too slow. */
const neverTooSlow = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(document, "hidden", { get: () => true }));
const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent: string[] }).sent);

test("a saved background is there before anyone sees the room, and stops when it is too heavy", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  await countSent(page);
  await signIn(page, testEmail("background"));
  await finishWelcome(page, "Bea Background", 4, 1980);
  await page.evaluate(() => localStorage.setItem("connect.background", "plain-light"));
  await startCall(page);
  await expect(page.getByRole("button", { name: "Stop video" })).toBeVisible({ timeout: 40_000 });
  await expect.poll(async () => (await sent(page)).length, { timeout: 30_000 }).toBeGreaterThan(0);
  expect((await sent(page)).filter((label) => /fake/i.test(label))).toEqual([]);

  // A page that hardly gets a turn for a while.
  await page.evaluate(() => {
    const end = Date.now() + 22_000;
    const busy = setInterval(() => {
      const until = Date.now() + 1200;
      while (Date.now() < until);
      if (Date.now() > end) clearInterval(busy);
    }, 1300);
  });
  await expect(page.getByText("Your video is off. This device is too slow")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole("button", { name: "Start video" })).toBeVisible();
  expect((await sent(page)).filter((label) => /fake/i.test(label))).toEqual([]);

  // Video again, without a background, and the next call does not begin with one.
  await page.getByRole("button", { name: "Start video" }).click();
  await expect(page.getByRole("button", { name: "Stop video" })).toBeVisible();
  await expect.poll(async () => (await sent(page)).some((label) => /fake/i.test(label))).toBe(true);
  await callMenu(page, "Background and sound");
  await expect(page.getByRole("button", { name: "None", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => localStorage.getItem("connect.background"))).toBeNull();
  await ctx.close();
});

test("a background chosen for one call is still there after coming back", async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  await countSent(page);
  await neverTooSlow(page);
  await signIn(page, testEmail("background2"));
  await finishWelcome(page, "Bo Back", 4, 1980);
  await startCall(page);
  await callMenu(page, "Background and sound");
  await page.getByRole("button", { name: "Plain", exact: true }).click();
  await page.waitForTimeout(3000);

  // Loaded again in the middle of the call, as after a crash.
  page.on("dialog", (d) => void d.accept());
  await page.reload();
  await page.getByRole("button", { name: /Start meeting|Join now/ }).click();
  await expect(page.getByRole("button", { name: "Stop video" })).toBeVisible({ timeout: 40_000 });
  await expect.poll(async () => (await sent(page)).length, { timeout: 30_000 }).toBeGreaterThan(0);
  expect((await sent(page)).filter((label) => /fake/i.test(label))).toEqual([]);

  // The next call begins as usual.
  await page.goto("/home");
  await startCall(page);
  await callMenu(page, "Background and sound");
  await expect(page.getByRole("button", { name: "None", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await ctx.close();
});

test("a background can be chosen before joining", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  await countSent(page);
  await neverTooSlow(page);
  await signIn(page, testEmail("background3"));
  await finishWelcome(page, "Bix Before", 4, 1980);
  await page.getByRole("button", { name: "New meeting" }).click();
  await expect(page.getByLabel("Your camera preview")).toBeVisible();
  await page.getByText(/^Change/).click();
  await page.getByLabel("Background").selectOption({ label: "Plain" });
  await page.getByText(/^Change/).click();
  await page.waitForTimeout(3000);
  // The camera is off when the background fails: this one works.
  await expect(page.getByLabel("Your camera preview")).toBeVisible();
  await page.getByRole("button", { name: "Start meeting" }).click();
  await expect(page.getByRole("button", { name: "Stop video" })).toBeVisible({ timeout: 40_000 });
  await expect.poll(async () => (await sent(page)).length, { timeout: 30_000 }).toBeGreaterThan(0);
  expect((await sent(page)).filter((label) => /fake/i.test(label))).toEqual([]);
  await callMenu(page, "Background and sound");
  await expect(page.getByRole("button", { name: "Plain", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => localStorage.getItem("connect.background"))).toBeNull();
});
