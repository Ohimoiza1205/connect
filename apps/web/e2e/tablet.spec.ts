import { expect, type Page } from "@playwright/test";
import { callMenu, databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// D-098: a teacher writes on a tablet while the call goes on at the computer.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 120_000 });
const controls = { name: "Call controls" };
const canvas = (page: Page) => page.locator("[data-board-canvas]");

test("the host writes on a second device, and the call stays on the first", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "three browsers in a call are enough on desktop");
  const options = {
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  };
  const laptop = await (await browser.newContext(options)).newPage();
  await signIn(laptop, testEmail("tablet"));
  await finishWelcome(laptop, "Hana Host", 4, 1980);
  await laptop.getByRole("button", { name: "New meeting" }).click();
  await expect(laptop).toHaveURL(/\/m\/[a-z-]+$/);
  const link = laptop.url();
  await laptop.getByRole("button", { name: "Start meeting" }).click();
  await expect(laptop.getByRole("toolbar", controls)).toBeVisible();

  const mia = await (await browser.newContext(options)).newPage();
  await mia.goto(link);
  await mia.getByLabel("Your name").fill("Mia Moss");
  await mia.getByRole("button", { name: "Ask to join" }).click();
  await laptop.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(mia.getByRole("toolbar", controls)).toBeVisible();

  // The code to scan, and the whiteboard opens for everyone.
  await callMenu(laptop, /^Write on a tablet/);
  await expect(laptop.getByAltText("QR code that opens the whiteboard")).toBeVisible();
  await expect(canvas(laptop)).toBeVisible({ timeout: 30_000 });
  await expect(canvas(mia)).toBeVisible({ timeout: 30_000 });

  // The same person on the tablet, by the meeting's link: only the whiteboard, no second call.
  const tablet = await (
    await browser.newContext({
      ...options,
      storageState: await laptop.context().storageState(),
      viewport: { width: 1024, height: 768 },
    })
  ).newPage();
  await tablet.goto(link);
  await tablet.getByRole("link", { name: "Only the whiteboard" }).click();
  await expect(tablet).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await expect(canvas(tablet)).toBeVisible({ timeout: 30_000 });
  await expect(tablet.getByText("All changes saved")).toBeVisible({ timeout: 20_000 });
  const box = (await canvas(tablet).boundingBox())!;
  await tablet.keyboard.press("p");
  await tablet.mouse.move(box.x + 400, box.y + 300);
  await tablet.mouse.down();
  await tablet.mouse.move(box.x + 520, box.y + 380, { steps: 5 });
  await tablet.mouse.up();
  for (const page of [tablet, laptop, mia]) {
    await expect(canvas(page)).toHaveAttribute("data-elements", "1", { timeout: 15_000 });
  }
  await expect(laptop.getByRole("toolbar", controls)).toBeVisible();

  // The address is of no use to anyone else.
  const stranger = await (await browser.newContext(options)).newPage();
  await signIn(stranger, testEmail("stranger"));
  await finishWelcome(stranger, "Nora Nobody", 4, 1980);
  await expect(stranger).toHaveURL(/\/home$/);
  expect((await stranger.request.get(tablet.url())).status()).toBe(404);
});
