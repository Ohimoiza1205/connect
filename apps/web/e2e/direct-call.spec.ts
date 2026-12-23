import { expect, test, type Browser } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

test("a call takes one press to make and one to answer, and hanging up ends it for both", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [{ page: ada }, { page: ben, email }] = await Promise.all([
    person(browser, "Ada Caller"),
    person(browser, "Ben Callee"),
  ]);
  await ada.goto("/messages");
  await ada.getByLabel(/email/i).fill(email);
  await ada.getByLabel(/email/i).press("Enter");
  await expect(ada).toHaveURL(/\/messages\/.+/);
  const talk = ada.url();

  // Answered with voice only: Ben hears and sees, and stays unseen.
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await expect(ada.getByRole("heading", { name: "Ben Callee" })).toBeVisible();
  const ring = ben.getByRole("alertdialog", { name: "Ada Caller is calling" });
  await expect(ring).toBeVisible({ timeout: 15_000 });
  // A key pressed while typing somewhere else must not answer.
  await ben.keyboard.press("Space");
  await expect(ring).toBeVisible();
  await ring.getByRole("button", { name: "Voice only" }).click();
  const controls = (p: typeof ada) => p.getByRole("toolbar", { name: "Call controls" });
  await expect(controls(ben)).toBeVisible();
  await expect(ben.getByRole("button", { name: "Start video" })).toBeVisible();
  await expect(ben.getByRole("button", { name: "Mute" })).toBeVisible();
  await expect(ada.getByRole("button", { name: "Stop video" })).toBeVisible();
  await expect(ben.locator("video").first()).toBeVisible();

  await ben.getByRole("button", { name: "End call" }).click();
  for (const p of [ada, ben]) {
    await expect(p.getByRole("heading", { name: "Call ended" })).toBeVisible();
  }

  // The old address opens nothing any more, and never a camera.
  const link = ada.url();
  await ada.goto(link);
  await expect(ada.getByText("This call has ended.")).toBeVisible();

  // Hanging up before an answer stops the ringing and leaves word.
  await ada.goto(talk);
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await ben.getByRole("link", { name: "Back to Home" }).click();
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await ada.getByRole("button", { name: "End call" }).click();
  await expect(ada.getByRole("button", { name: "Call again" })).toBeVisible();
  await expect(ring).toHaveCount(0, { timeout: 15_000 });
  await ben.goto("/notifications");
  // The missed call leads to the person, and stands there with the calls before it.
  await ben.getByRole("link", { name: /Missed call from Ada Caller/ }).click();
  const log = ben.getByRole("region", { name: "Messages" }).or(ben.getByRole("log"));
  await expect(ben).toHaveURL(/\/messages\/[0-9a-f-]+$/);
  await expect(log.getByText(/^Missed call, /)).toBeVisible();
  await expect(log.getByText(/^Called you, /).first()).toBeVisible();
  await expect(ben.getByRole("button", { name: "Call", exact: true })).toBeVisible();
  await ben.goto("/notifications");
  await expect(ben.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
});
