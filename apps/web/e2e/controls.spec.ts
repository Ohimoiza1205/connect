import { expect, test, type Browser } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// Phase 14: participant permissions, Allow to talk, breakout rooms and co-hosts, through a
// real local LiveKit server with fake devices.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function newContext(browser: Browser) {
  return browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
}

test("host limits participants, runs breakout rooms and makes a co-host", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "two browsers in a call are enough on desktop");
  test.setTimeout(180_000);
  const hostCtx = await newContext(browser);
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("ctlhost"));
  await finishWelcome(host, "Hana Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const userCtx = await newContext(browser);
  const user = await userCtx.newPage();
  await signIn(user, testEmail("ctluser"));
  await finishWelcome(user, "Pia Person", 6, 1990);
  await user.goto(link);
  await user.getByRole("button", { name: "Ask to join" }).click();
  await expect(host.getByText("1 person is waiting in the lobby")).toBeVisible({ timeout: 30_000 });
  await host.getByRole("button", { name: "Admit all" }).click();
  await expect(user.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(user.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Chat off: the participant cannot write any more.
  await host.getByRole("button", { name: /^People/ }).click();
  await host.getByLabel("Send chat messages").uncheck();
  await user.getByRole("button", { name: "Chat" }).click();
  await expect(user.getByText("The host has turned off chat for participants.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(user.getByLabel("Message everyone")).toBeHidden();
  await user.getByRole("button", { name: "Close panel" }).click();

  // Unmuting off: the media server takes the microphone away.
  await host.getByLabel("Unmute themselves").uncheck();
  await expect(user.getByRole("button", { name: "Unmute" })).toBeVisible({ timeout: 15_000 });
  await user.getByRole("button", { name: "Unmute" }).click();
  await expect(
    user.getByText("The host has turned off unmuting. Raise your hand to ask to talk."),
  ).toBeVisible();

  // Allow to talk lets one person speak again.
  await host.getByRole("button", { name: "More options for Pia Person" }).click();
  await host.getByRole("button", { name: "Allow to talk" }).click();
  await expect(
    user.getByText("The host is letting you talk. Unmute when you are ready."),
  ).toBeVisible({ timeout: 15_000 });
  await expect(async () => {
    await user.getByRole("button", { name: "Unmute" }).click();
    await expect(user.getByRole("button", { name: "Mute", exact: true })).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: 15_000 });
  await host.getByRole("button", { name: "Close panel" }).click();

  // Breakout rooms: one room, everyone assigned automatically.
  await host.getByRole("button", { name: "Rooms" }).click();
  await host.getByLabel("Number of rooms").fill("1");
  await host.getByRole("button", { name: "Open rooms" }).click();
  await expect(user.getByText("You are in Room 1.")).toBeVisible({ timeout: 20_000 });
  await expect(user.getByRole("button", { name: "Whiteboard" })).toHaveCount(0);
  await expect(host.getByRole("region", { name: "Room 1" })).toContainText("Pia Person", {
    timeout: 15_000,
  });

  // A message reaches every room.
  await host.getByLabel("Message to all rooms").fill("Two minutes left");
  await host.getByRole("button", { name: "Send", exact: true }).click();
  await expect(user.getByText("Two minutes left", { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await user.getByRole("button", { name: "OK", exact: true }).click();

  // The host visits the room, then closes all rooms.
  await host.getByRole("button", { name: "Join Room 1" }).click();
  await expect(host.getByText("You are in Room 1.")).toBeVisible({ timeout: 20_000 });
  await expect(host.getByText("Pia Person", { exact: true })).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Rooms" }).click();
  await host.getByRole("button", { name: "Close all rooms" }).click();
  await expect(
    user.getByText("Breakout rooms have closed. You are back in the main room."),
  ).toBeVisible({ timeout: 20_000 });
  await expect(user.getByRole("button", { name: "Whiteboard" })).toBeVisible();

  // Co-host: the participant gets host controls, but not "End meeting for everyone".
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 20_000,
  });
  await host.getByRole("button", { name: /^People/ }).click();
  await host.getByRole("button", { name: "More options for Pia Person" }).click({
    timeout: 20_000,
  });
  await host.getByRole("button", { name: "Make co-host" }).click();
  await expect(user.getByText("You are now a co-host. You can use host controls.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(user.getByRole("button", { name: "Rooms" })).toBeVisible();
  await user.getByRole("button", { name: /^People/ }).click();
  await expect(user.getByRole("button", { name: "Lock meeting" })).toBeVisible();
  await expect(user.getByRole("button", { name: "End meeting for everyone" })).toHaveCount(0);
  // A co-host can chat even though chat is off for participants.
  await expect(user.getByLabel("Send chat messages")).not.toBeChecked();

  await hostCtx.close();
  await userCtx.close();
});
