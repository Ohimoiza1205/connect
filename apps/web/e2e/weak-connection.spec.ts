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

// D-098: what was said while someone was cut off reaches them when they are back.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 150_000 });
test.use({ actionTimeout: 15_000 });
const controls = { name: "Call controls" };

/** A page whose way out can be cut and mended, as a train in a tunnel does. */
async function open(browser: Browser) {
  const page = await (
    await browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    })
  ).newPage();
  await page.addInitScript(() => {
    const w = window as unknown as { cut: boolean; walled: boolean; cutNow: () => void };
    w.cut = false;
    w.walled = false;
    const open = new Set<{ close(): void }>();
    const Socket = window.WebSocket;
    window.WebSocket = class extends Socket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(w.cut ? "ws://127.0.0.1:9/" : url, protocols);
        open.add(this);
      }
    };
    /** Only by way of a relay, and there is none. */
    const walled = (config?: RTCConfiguration): RTCConfiguration | undefined =>
      w.walled ? { ...config, iceServers: [], iceTransportPolicy: "relay" } : config;
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor(config?: RTCConfiguration) {
        super(walled(config));
        open.add(this);
      }
      setConfiguration(config?: RTCConfiguration) {
        super.setConfiguration(walled(config));
      }
    };
    w.cutNow = () => {
      w.cut = true;
      open.forEach((o) => o.close());
      open.clear();
    };
  });
  return page;
}
const cut = (page: Page) =>
  page.evaluate(() => (window as unknown as { cutNow: () => void }).cutNow());
const mend = (page: Page) =>
  page.evaluate(() => ((window as unknown as { cut: boolean }).cut = false));

/** A host and a guest in one call. */
async function together(browser: Browser) {
  const [host, mia] = await Promise.all([open(browser), open(browser)]);
  await signIn(host, testEmail("weakhost"));
  await finishWelcome(host, "Hana Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", controls)).toBeVisible({ timeout: 30_000 });
  await mia.goto(link);
  await mia.getByLabel("Your name").fill("Mia Moss");
  await mia.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(mia.getByRole("toolbar", controls)).toBeVisible({ timeout: 30_000 });
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });
  return { host, mia };
}

test("after a break the call is as everyone else has it", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "two browsers in a call are enough on desktop");
  const { host, mia } = await together(browser);
  await mia.getByRole("button", { name: "Raise hand" }).click();
  const hands = host.getByRole("region", { name: "Raised hands" });
  await expect(hands).toContainText("Mia Moss");

  // Mia is gone for a moment. Meanwhile the host opens the board and turns off the chat.
  await cut(mia);
  await expect(mia.getByText("Connection lost. Reconnecting...")).toBeVisible();
  await host.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await openPeople(host);
  await meetingControls(host);
  await host.getByRole("checkbox", { name: /chat/i }).click();
  await mend(mia);
  await expect(mia.getByText("Connection lost. Reconnecting...")).toHaveCount(0, {
    timeout: 60_000,
  });
  await expect(mia.locator("[data-board-canvas]")).toBeVisible({ timeout: 30_000 });
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await expect(mia.getByText("The host has turned off chat for participants.")).toBeVisible();
  await expect(hands).toContainText("Mia Moss");

  // Only sound, and the pictures again.
  await callMenu(mia, /Sound only/);
  await expect(mia.getByText("Videos are off for you.", { exact: false })).toBeVisible();
  await expect(mia.getByRole("button", { name: "Mute", exact: true })).toBeVisible();
});

test("someone cut off in a breakout room is not left behind there", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "two browsers in a call are enough on desktop");
  const { host, mia } = await together(browser);
  await callMenu(host, /^Breakout rooms/);
  await host.getByRole("button", { name: /^Open/ }).click();
  await expect(mia.getByText("Room 1", { exact: true })).toBeVisible({ timeout: 30_000 });
  // At any moment, also on the way into the room.
  await cut(mia);
  await expect(
    mia.getByText(/Connection lost\. Reconnecting|You were disconnected/).first(),
  ).toBeVisible({ timeout: 30_000 });
  await host.getByRole("button", { name: "Close all rooms" }).click();
  await mend(mia);
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(mia.getByText("Room 1", { exact: true })).toHaveCount(0);
});

test("a call between two people goes on after one of them was cut off", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "two browsers in a call are enough on desktop");
  const [ada, ben] = await Promise.all([open(browser), open(browser)]);
  const email = testEmail("weakben");
  await Promise.all([
    signIn(ada, testEmail("weakada")).then(() => finishWelcome(ada, "Ada Caller", 4, 1980)),
    signIn(ben, email).then(() => finishWelcome(ben, "Ben Callee", 4, 1980)),
  ]);
  await expect(ada).toHaveURL(/\/home$/);
  await expect(ben).toHaveURL(/\/home$/);
  await ada.goto("/messages");
  await ada.getByLabel(/email/i).fill(email);
  await ada.getByLabel(/email/i).press("Enter");
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await ben.getByRole("button", { name: "Voice only" }).click({ timeout: 20_000 });
  await expect(ben.locator("video").first()).toBeVisible({ timeout: 40_000 });

  // Long enough for the call to give up on Ben, and for Ada to see that.
  await cut(ben);
  await expect(ada.getByText(/^Ben lost the connection/)).toBeVisible({ timeout: 60_000 });
  await expect(ben.getByRole("heading", { name: "The connection was lost" })).toBeVisible({
    timeout: 60_000,
  });
  await mend(ben);
  await expect(ben.locator("video").first()).toBeVisible({ timeout: 60_000 });
  await expect(ada.getByText(/^Ben lost the connection/)).toHaveCount(0);
  await expect(ben.getByRole("button", { name: "Start video" })).toBeVisible();
  await ada.getByRole("button", { name: "End call" }).click();
  await expect(ben.getByRole("heading", { name: "Call ended" })).toBeVisible();
});

test("a network that blocks calls is named, and nobody is said to be alone meanwhile", async ({
  browser,
}) => {
  const page = await open(browser);
  await signIn(page, testEmail("walled"));
  await finishWelcome(page, "Wanda Walled", 4, 1980);
  await page.getByRole("button", { name: "New meeting" }).click();
  await expect(page).toHaveURL(/\/m\/[a-z-]+$/);
  // As in a school or an office: the page works, and sound and video get nowhere.
  await page.evaluate(() => ((window as unknown as { walled: boolean }).walled = true));
  await page.getByRole("button", { name: "Start meeting" }).click();
  await expect(page.getByText("Still connecting. Your connection is slow.")).toBeVisible({
    timeout: 12_000,
  });
  await expect(page.getByText("You are the only one here")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "The call did not connect" })).toBeVisible({
    timeout: 40_000,
  });
  await expect(page.getByText(/^Your network may block video calls/)).toBeVisible();
  await page.evaluate(() => ((window as unknown as { walled: boolean }).walled = false));
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Start meeting" }).click();
  await expect(page.getByText("You are the only one here")).toBeVisible({ timeout: 20_000 });
});
