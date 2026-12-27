import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// D-101: whoever comes into a call hears the people who were there before them.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 150_000 });
const controls = { name: "Call controls" };

const open = async (browser: Browser) =>
  (
    await browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    })
  ).newPage();

/** How many voices really play here, not only arrive. */
const voices = (page: Page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll("audio")].filter(
        (a) => !a.paused && a.currentTime > 0 && (a.srcObject as MediaStream | null)?.active,
      ).length,
  );
const hearEachOther = async (...pages: Page[]) => {
  for (const page of pages) await expect.poll(() => voices(page), { timeout: 20_000 }).toBe(1);
};

async function again(page: Page) {
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  // A host is asked what they mean.
  const menu = page.getByRole("button", { name: /Leave the meeting/ });
  const over = page.getByRole("button", { name: "Rejoin" });
  await expect(menu.or(over)).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await over.click();
  await page.getByRole("button", { name: /^(Start meeting|Join now|Ask to join)$/ }).click();
  await expect(page.getByRole("toolbar", controls)).toBeVisible({ timeout: 30_000 });
}

test("both hear each other after either of them left and came back", async ({ browser }) => {
  const [host, mia] = await Promise.all([open(browser), open(browser)]);
  await signIn(host, testEmail("rejoinhost"));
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
  await hearEachOther(host, mia);

  await again(mia);
  await hearEachOther(host, mia);
  await again(host);
  await hearEachOther(host, mia);
});

test("the camera on the back of a phone can be used", async ({ browser }) => {
  test.skip(test.info().project.name !== "phone", "only phones and tablets have two sides");
  const page = await open(browser);
  // The test browser has one camera. This gives it two, as a phone has, one open at a time.
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    const real = media.getUserMedia.bind(media);
    let now: MediaStreamTrack | null = null;
    media.getUserMedia = async (how) => {
      const video = how?.video;
      if (!video) return real(how);
      if (now?.readyState === "live") throw new DOMException("in use", "NotReadableError");
      const want = typeof video === "object" ? video : {};
      const read = (v: unknown) =>
        typeof v === "object" && v
          ? ((v as { exact?: string; ideal?: string }).exact ?? (v as { ideal?: string }).ideal)
          : v;
      const back = read(want.facingMode) === "environment" || read(want.deviceId) === "back";
      // A phone takes a moment, and people press before it is ready.
      await new Promise((ready) => setTimeout(ready, 700));
      const stream = await real({ ...how, video: true });
      const track = (now = stream.getVideoTracks()[0]!);
      const settings = track.getSettings.bind(track);
      track.getSettings = () => ({
        ...settings(),
        deviceId: back ? "back" : "front",
        facingMode: back ? "environment" : "user",
      });
      return stream;
    };
  });
  await signIn(page, testEmail("backcamera"));
  await finishWelcome(page, "Hana Host", 4, 1980);
  await page.getByRole("button", { name: "New meeting" }).click();
  const mirrored = /-scale-x-100/;
  const preview = page.getByLabel("Your camera preview");
  await expect(preview).toHaveClass(mirrored);
  const turn = page.getByRole("button", { name: "Turn camera around" });
  await turn.click();
  await expect(preview).not.toHaveClass(mirrored);

  // The call begins with the camera that was chosen, and turns back.
  await page.getByRole("button", { name: "Start meeting" }).click();
  await expect(page.getByRole("toolbar", controls)).toBeVisible({ timeout: 30_000 });
  const own = page.getByTestId("tile").locator("video");
  await expect(own).toBeVisible();
  await expect(own).not.toHaveClass(mirrored);
  await turn.click();
  await expect(own).toHaveClass(mirrored);
  await turn.click();
  await expect(own).not.toHaveClass(mirrored);
  const playing = () => own.evaluate((v: HTMLVideoElement) => v.currentTime);
  const then = await playing();
  await expect.poll(playing).toBeGreaterThan(then);
});
