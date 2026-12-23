import { expect, test, type Browser } from "@playwright/test";
import { callMenu, databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// D-055: what the call says is true, hands are dealt with in order, and the whiteboard and the
// chat survive leaving, coming back and breakout rooms.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 110_000 });
test.use({ actionTimeout: 15_000 });
const controls = { name: "Call controls" };

const open = async (browser: Browser) =>
  (
    await browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    })
  ).newPage();

test("hands, the board, the chat and the camera in a call with breakout rooms", async ({
  browser,
}) => {
  test.skip(test.info().project.name === "phone", "two browsers in a call are enough on desktop");
  const [host, mia] = await Promise.all([open(browser), open(browser)]);
  await signIn(host, testEmail("truthhost"));
  await finishWelcome(host, "Hana Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", controls)).toBeVisible();
  await mia.goto(link);
  await mia.getByLabel("Your name").fill("Mia Moss");
  await mia.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(mia.getByRole("toolbar", controls)).toBeVisible();
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Your own camera is your own doing.
  await mia.getByRole("button", { name: "Stop video" }).click();
  await expect(mia.getByRole("button", { name: "Start video" })).toBeVisible();
  await mia.waitForTimeout(500);
  await expect(mia.getByText("The host turned off your video.")).toHaveCount(0);

  // A raised hand stays in front of the host until it is dealt with.
  await mia.getByRole("button", { name: "Raise hand" }).click();
  await expect(mia.getByText("Your hand is up. You are next.")).toBeVisible();
  const hands = host.getByRole("region", { name: "Raised hands" });
  await expect(hands).toContainText("Mia Moss (Guest) has a hand up");
  await hands.getByRole("button", { name: "Let them talk" }).click();
  await expect(hands).toHaveCount(0);
  await expect(mia.getByText("The host is letting you talk.")).toBeVisible();
  await expect(mia.getByRole("button", { name: "Raise hand" })).toBeVisible();

  // The keyboard goes into the chat and back out.
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await expect(mia.getByLabel("Message everyone")).toBeFocused();
  await mia.keyboard.type("Homework is on page 12");
  await mia.keyboard.press("Enter");
  await expect(mia.getByRole("log").getByText("Homework is on page 12")).toBeVisible();
  await mia.keyboard.press("Escape");
  await expect(mia.getByRole("button", { name: /^Chat/ })).toBeFocused();

  // The whiteboard is still open for a host who leaves and comes back.
  await host.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await expect(mia.locator("[data-board-canvas]")).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Leave", exact: true }).click();
  await host.getByRole("button", { name: /Leave the meeting/ }).click();
  await host.getByRole("button", { name: "Rejoin" }).click();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.locator("[data-board-canvas]")).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await expect(mia.locator("[data-board-canvas]")).toHaveCount(0);

  // A hand in a breakout room reaches the host in the main room.
  await callMenu(host, "Breakout rooms");
  await host.getByRole("button", { name: "Open rooms" }).click();
  await expect(mia.getByText("You are in Room 1.").first()).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Close panel" }).click();
  await expect(host.getByText("Everyone is in breakout rooms")).toBeVisible();
  await mia.getByRole("button", { name: "Raise hand" }).click();
  await expect(mia.getByText("Your hand is up. The host has been told.")).toBeVisible();
  await expect(hands).toContainText("Mia Moss (Guest) in Room 1 has a hand up");
  await hands.getByRole("button", { name: "Go to Room 1" }).click();
  await expect(host.getByText("Mia Moss (Guest)", { exact: true })).toBeVisible({
    timeout: 20_000,
  });

  // The hand is still up after the host moved.
  await expect(hands).toContainText("Mia Moss (Guest) has a hand up");
  await hands.getByRole("button", { name: "Lower hand" }).click();
  await expect(mia.getByRole("button", { name: "Raise hand" })).toBeVisible();
  await expect(hands).toHaveCount(0);

  // What was written before the rooms opened is still there.
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await expect(mia.getByRole("log").getByText("Homework is on page 12")).toBeVisible();

  // She can go back to everyone by herself, without leaving the meeting.
  await mia.getByRole("button", { name: "Close panel" }).click();
  await mia.getByRole("button", { name: "Leave", exact: true }).click();
  await mia.getByRole("button", { name: "Back to the main room" }).click();
  await expect(mia.getByRole("button", { name: "Whiteboard" }).first()).toBeAttached({
    timeout: 20_000,
  });
  await expect(host.getByText("Mia Moss (Guest)", { exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });

  // What she writes is read by a host who has the chat closed.
  await callMenu(host, "Breakout rooms");
  await host.getByRole("button", { name: "Close all rooms" }).click();
  await expect(host.getByText("Mia Moss (Guest)", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });
  // The media server passes words on only once the line for them is open, just after the picture.
  await mia.waitForTimeout(1500);
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await mia.getByLabel("Message everyone").fill("Why is it minus two?");
  await mia.keyboard.press("Enter");
  await host.getByRole("button", { name: /Why is it minus two\?/ }).click();
  await expect(host.getByRole("log")).toContainText("Why is it minus two?");
});
