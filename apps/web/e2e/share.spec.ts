import { expect, type Browser, type Page } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  finishWelcome,
  meetingControls,
  openPeople,
  randomIp,
  signIn,
  testEmail,
} from "./helpers";
import { test } from "./test";

// Screen sharing and annotations (Phase 10) through a local LiveKit server. Chrome's fake media
// flags also answer the screen picker with a fake screen.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function newContext(browser: Browser) {
  return browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
}

async function draw(page: Page) {
  const canvas = page.locator("canvas[data-strokes]");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(box.x + box.width * (0.3 + i * 0.03), box.y + box.height * 0.4);
  }
  await page.mouse.up();
}

test("people share their screen, draw on it, and the host controls who may share", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "phone browsers cannot share a screen");
  test.setTimeout(150_000);
  const hostCtx = await newContext(browser);
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("sharehost"));
  await finishWelcome(host, "Sara Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  // Cameras off: CI machines are small, and the screen is what this test is about.
  await host.getByRole("button", { name: "Turn off camera" }).click();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const guestCtx = await newContext(browser);
  const guest = await guestCtx.newPage();
  await guest.goto(link);
  await guest.getByLabel("Your name").fill("Pia Guest");
  await guest.getByRole("button", { name: "Turn off camera" }).click();
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(guest.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(guest.getByText("Sara Host", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Speaker view puts one person large.
  await callMenu(host, "Speaker view");
  await expect(host.getByLabel("Speaker", { exact: true })).toBeVisible();

  // The guest shares; everyone sees it on the stage.
  await guest.getByRole("button", { name: "Share screen" }).click();
  await expect(guest.getByText("You are sharing your screen")).toBeVisible();
  await expect(host.getByRole("region", { name: "Shared screen" })).toContainText(
    "Pia Guest (Guest) is presenting",
    { timeout: 20_000 },
  );
  await expect(host.getByLabel("Pia Guest (Guest)'s shared screen")).toBeVisible();

  // The presenter draws; the host sees it. The host clears everything.
  await guest.getByRole("button", { name: "Annotate" }).click();
  await guest.getByRole("button", { name: "Blue" }).click();
  await draw(guest);
  await expect(guest.locator("canvas[data-strokes]")).toHaveAttribute("data-strokes", "1");
  await expect(host.locator("canvas[data-strokes]")).toHaveAttribute("data-strokes", "1", {
    timeout: 10_000,
  });
  await host.getByRole("button", { name: "Annotate" }).click();
  await host.getByRole("button", { name: "Clear all" }).click();
  await expect(guest.locator("canvas[data-strokes]")).toHaveAttribute("data-strokes", "0", {
    timeout: 10_000,
  });

  // The host stops the guest's share.
  await host.getByRole("button", { name: "Stop their share" }).click();
  await expect(guest.getByText("The host stopped your screen share.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(host.getByRole("region", { name: "Shared screen" })).toHaveCount(0, {
    timeout: 15_000,
  });

  // Only hosts may share now: the media server refuses the guest.
  await openPeople(host);
  await meetingControls(host);
  await host.getByLabel("Share their screen").uncheck();
  await host.getByRole("button", { name: "Close panel" }).click();
  await expect(async () => {
    await guest.getByRole("button", { name: "Share screen" }).click();
    await expect(guest.getByText("Only hosts can share their screen in this meeting.")).toBeVisible(
      { timeout: 2_000 },
    );
  }).toPass({ timeout: 15_000 });
  await expect(host.getByRole("region", { name: "Shared screen" })).toHaveCount(0);

  // The host can still share, and stops presenting.
  await host.getByRole("button", { name: "Share screen" }).click();
  await expect(guest.getByRole("region", { name: "Shared screen" })).toContainText(
    "Sara Host is presenting",
    { timeout: 20_000 },
  );
  await host
    .getByRole("region", { name: "Shared screen" })
    .getByRole("button", { name: "Stop sharing" })
    .click();
  await expect(guest.getByRole("region", { name: "Shared screen" })).toHaveCount(0, {
    timeout: 15_000,
  });

  await hostCtx.close();
  await guestCtx.close();
});
