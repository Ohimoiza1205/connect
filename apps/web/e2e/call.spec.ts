import { expect, type Browser } from "@playwright/test";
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

// Real calls through a local LiveKit server (`livekit-server --dev`), with fake devices.
databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function newContext(browser: Browser) {
  return browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
}

test("host starts a call, admits a guest from the lobby, chats and removes them", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const hostCtx = await newContext(browser);
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("callhost"));
  await finishWelcome(host, "Cara Host", 4, 1980);
  await expect(host).toHaveURL(/\/home$/);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await expect(host.getByLabel("Your camera preview")).toBeVisible();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await expect(host.getByText("You", { exact: true })).toBeVisible();
  // Phone browsers have no screen picker, so there is no Share button there (Phase 10).
  await expect(host.getByRole("button", { name: "Share screen" })).toHaveCount(
    test.info().project.name === "phone" ? 0 : 1,
  );

  // The way out is never off the screen: the smallest phone, with the largest letters.
  if (test.info().project.name === "phone") {
    const usual = host.viewportSize()!;
    const larger = (on: boolean) =>
      host.evaluate((x) => document.documentElement.classList.toggle("letters-larger", x), on);
    await host.setViewportSize({ width: 320, height: 640 });
    await larger(true);
    for (const name of ["Mute", "More", "Leave"])
      await expect(host.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
    await larger(false);
    await host.setViewportSize(usual);
  }

  // Background blur runs on the device, with assets from our own site (D-026).
  const blocked: string[] = [];
  host.on("console", (m) => {
    if (/Content Security Policy|Refused to/.test(m.text())) blocked.push(m.text());
  });
  const assets: string[] = [];
  host.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) blocked.push(r.url());
    if (r.url().includes("/vendor/mediapipe/")) assets.push(r.url());
  });
  await callMenu(host, "Background and sound");
  await host.getByRole("button", { name: "Blur", exact: true }).click();
  await expect(host.getByRole("button", { name: "Blur", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await host.waitForTimeout(3000);
  await expect(host.getByText("Background effects could not start on this device.")).toHaveCount(0);
  expect(blocked).toEqual([]);
  expect(assets.some((u) => u.endsWith("selfie_segmenter.tflite"))).toBe(true);
  // Turn it off again: the model is heavy, and CI runners have only two CPU cores to share
  // between both browsers, LiveKit and the app.
  await host.getByRole("button", { name: "None", exact: true }).click();
  await expect(host.getByRole("button", { name: "None", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await host.getByRole("button", { name: "Close panel" }).click();

  // A guest asks to join and waits in the lobby.
  const guestCtx = await newContext(browser);
  const guest = await guestCtx.newPage();
  await guest.goto(link);
  await guest.getByLabel("Your name").fill("Gus Guest");
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await expect(guest.getByText(/ can see that you are here$/)).toBeVisible();

  // The host is told and admits them.
  await expect(host.getByText(/ wants to join$/)).toBeVisible({ timeout: 30_000 });
  await host.getByRole("button", { name: "Admit", exact: true }).click();
  await expect(guest.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(host.getByText("Gus Guest (Guest)", { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  // CI machines are slow when the whiteboard tests run alongside: allow time for media.
  await expect(guest.getByText("Cara Host", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Chat reaches the other side.
  await guest.getByRole("button", { name: "Chat" }).click();
  await guest.getByLabel("Message everyone").fill("Hello from the guest");
  await guest.getByRole("button", { name: "Send", exact: true }).click();
  await host.getByRole("button", { name: /Chat/ }).click();
  await expect(host.getByRole("log", { name: "Messages" })).toContainText("Hello from the guest");
  // On phones a panel fills the screen; close it to get back to the controls.
  await host.getByRole("button", { name: "Close panel" }).click();
  await guest.getByRole("button", { name: "Close panel" }).click();

  // Raised hands show on the tile.
  if (test.info().project.name === "phone") await callMenu(guest, "Raise hand");
  else await guest.getByRole("button", { name: "Raise hand" }).click();
  await expect(host.getByText("Hand raised").first()).toBeAttached();

  // The host removes the guest, who cannot come back.
  await openPeople(host);
  await host.getByRole("button", { name: "More options for Gus Guest (Guest)" }).click();
  await host.getByRole("button", { name: "Remove from meeting" }).click();
  await expect(guest.getByText("The host removed you from this meeting")).toBeVisible({
    timeout: 15_000,
  });

  // Ending for everyone closes an instant meeting for good.
  // Alone again, the host finds it among the meeting controls.
  await meetingControls(host);
  await host.getByRole("button", { name: "End meeting for everyone" }).click();
  await expect(host.getByText("The meeting has ended for everyone")).toBeVisible({
    timeout: 15_000,
  });
  await host.goto(link);
  await expect(host.getByText("This meeting has ended.")).toBeVisible();
  await expect(host.getByRole("link", { name: "Notes and whiteboard" })).toBeVisible();
  await hostCtx.close();
  await guestCtx.close();
});
