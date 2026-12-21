import { statSync } from "node:fs";
import { expect, test, type Browser } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// Phase 15: recording on the host's device with notices for everyone (REC-01, REC-03) and the
// captions switch (REC-04), through a real local LiveKit server.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function newContext(browser: Browser) {
  return browser.newContext({
    permissions: ["camera", "microphone"],
    acceptDownloads: true,
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
}

test("recording is announced to everyone and saved on the host's computer", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "phones cannot record a tab");
  test.setTimeout(180_000);
  const hostCtx = await newContext(browser);
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("rechost"));
  await finishWelcome(host, "Rhea Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const guestCtx = await newContext(browser);
  const guest = await guestCtx.newPage();
  await guest.goto(link);
  await guest.getByLabel("Your name").fill("Gil Guest");
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await expect(host.getByText("1 person is waiting in the lobby")).toBeVisible({ timeout: 30_000 });
  await host.getByRole("button", { name: "Admit all" }).click();
  await expect(guest.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 15_000,
  });
  // Guests cannot record.
  await expect(guest.getByRole("button", { name: "Record" })).toHaveCount(0);

  // The host records: the guest is told and can leave.
  await host.getByRole("button", { name: "Record" }).click();
  await expect(host.getByRole("button", { name: "Stop recording" })).toBeVisible({
    timeout: 15_000,
  });
  const notice = guest.getByRole("alertdialog", { name: "This meeting is being recorded" });
  await expect(notice).toBeVisible({ timeout: 15_000 });
  await expect(notice).toContainText("Rhea Host is recording");
  await expect(notice.getByRole("button", { name: "Leave meeting" })).toBeVisible();
  await notice.getByRole("button", { name: "OK" }).click();
  await expect(guest.getByTestId("recording-indicator")).toBeVisible();

  // Someone arriving now is told before they join.
  const lateCtx = await newContext(browser);
  const late = await lateCtx.newPage();
  await late.goto(link);
  await expect(late.getByText("This meeting is being recorded")).toBeVisible();
  await expect(
    late.getByText(/by Rhea Host. If you join, you will be in the recording/),
  ).toBeVisible();
  await lateCtx.close();

  // Captions can be switched on (whether this browser can caption its own speech varies).
  await guest.getByRole("button", { name: "Captions" }).click();
  await expect(guest.getByRole("button", { name: "Captions" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Stopping saves the file on the host's computer and clears the notice for everyone.
  await host.waitForTimeout(2500);
  const download = host.waitForEvent("download");
  await host.getByRole("button", { name: "Stop recording" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^Rhea Host's meeting \d{4}-\d\d-\d\d \d{4}\.webm$/);
  expect(statSync(await file.path()).size).toBeGreaterThan(1000);
  await expect(host.getByText("Recording saved to your computer.")).toBeVisible();
  await expect(guest.getByTestId("recording-indicator")).toHaveCount(0, { timeout: 15_000 });

  await hostCtx.close();
  await guestCtx.close();
});
