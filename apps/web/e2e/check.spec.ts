import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./test";

// D-057: a real camera, microphone and speaker check before a call. Chromium's fake devices show
// a green test picture and beep, so the whole path runs for real.

/** Counts what the page asks for, and keeps every track so a test can see that it was let go. */
async function watchDevices(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { asked: MediaStreamConstraints[]; tracks: MediaStreamTrack[] };
    w.asked = [];
    w.tracks = [];
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      w.asked.push(c ?? {});
      const stream = await real(c);
      w.tracks.push(...stream.getTracks());
      return stream;
    };
  });
}
const asked = (page: Page) =>
  page.evaluate(() => (window as unknown as { asked: unknown[] }).asked.length);
const running = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { tracks: MediaStreamTrack[] }).tracks.filter(
        (t) => t.readyState === "live",
      ).length,
  );
/** Makes the browser refuse, with the name and words it would use. */
async function refuse(page: Page, name: string, state?: PermissionState, message = "") {
  await page.addInitScript(
    ({ name, state, message }) => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException(message, name));
      if (state) navigator.permissions.query = async () => ({ state }) as PermissionStatus;
    },
    { name, state, message },
  );
}
const button = (page: Page, name: string) =>
  page.locator(".check").getByRole("button", { name, exact: true });
const heading = (page: Page) => page.locator(".check h2");

test("someone checks camera, microphone and speaker with the keyboard, and nothing leaves the page", async ({
  page,
}) => {
  const sent: string[] = [];
  const broken: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") sent.push(r.url());
  });
  page.on("console", (m) => {
    if (m.type() === "error") broken.push(m.text());
  });
  await watchDevices(page);
  await page.goto("/check");
  expect(await asked(page)).toBe(0);
  await button(page, "Start").press("Enter");
  await expect(heading(page)).toHaveText("There you are. Say hello.");
  await expect(heading(page)).toBeFocused();
  expect(await asked(page)).toBe(1);
  // The picture really runs.
  await expect
    .poll(() => page.locator(".check-live").evaluate((v: HTMLVideoElement) => v.videoWidth))
    .toBeGreaterThan(0);
  await button(page, "Record my hello").press("Enter");
  await expect(heading(page)).toHaveText("Get ready to say hello");
  await expect(heading(page)).toBeFocused();
  await expect(heading(page)).toHaveText("Say hello now");
  await expect(heading(page)).toHaveText("Now see it as they will", { timeout: 10_000 });
  // Off before it is played back.
  expect(await running(page)).toBe(0);
  await button(page, "Play my hello").press("Enter");
  await expect(heading(page)).toHaveText("Did you hear yourself?", { timeout: 10_000 });
  await button(page, "No").press("Enter");
  await expect(page.getByText("Turn the sound up")).toBeVisible();
  await button(page, "Play it again").press("Enter");
  await expect(heading(page)).toHaveText("Did you hear yourself?");
  await button(page, "Yes").press("Enter", { timeout: 10_000 });
  await expect(heading(page)).toHaveText("Your camera and sound work");
  expect(sent).toEqual([]);
  expect(broken).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  await page.getByRole("link", { name: "Practice joining a call" }).click();
  await expect(page).toHaveURL(/\/help#practice$/);
});

test("the camera goes off when the page is left, put away or stopped", async ({ page }) => {
  await watchDevices(page);
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(button(page, "Record my hello")).toBeVisible();
  expect(await running(page)).toBe(2);
  await button(page, "Stop").click();
  expect(await running(page)).toBe(0);

  await button(page, "Start").click();
  await expect(button(page, "Record my hello")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "visibilityState");
  });
  await expect(button(page, "Start")).toBeVisible();
  expect(await running(page)).toBe(0);

  await button(page, "Start").click();
  await button(page, "Record my hello").click();
  await page.getByRole("link", { name: "Connect home" }).first().click();
  await expect(page).toHaveURL(/\/$/);
  expect(await running(page)).toBe(0);
});

test("a yes that comes after leaving does not turn the camera on", async ({ page }) => {
  await watchDevices(page);
  await page.addInitScript(() => {
    const now = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async (c) => {
      await new Promise((r) => setTimeout(r, 1200));
      return now(c);
    };
  });
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(heading(page)).toHaveText("Now choose Allow");
  await button(page, "Go back").click();
  await page.waitForFunction(
    () => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.length === 2,
  );
  await expect.poll(() => running(page)).toBe(0);
  await expect(button(page, "Start")).toBeVisible();
});

test("a computer without a speaker is not told that its microphone is silent", async ({ page }) => {
  // As Firefox does there: the microphone records, but nothing can be measured.
  await page.addInitScript(() => {
    Object.defineProperty(AudioContext.prototype, "state", { get: () => "suspended" });
    AudioContext.prototype.resume = () => new Promise(() => {});
  });
  await page.goto("/check");
  await button(page, "Start").click();
  await button(page, "Record my hello").click();
  await expect(button(page, "Play my hello")).toBeVisible({ timeout: 12_000 });
});

test("silence is noticed before anyone listens to nothing", async ({ page }) => {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const stream = await real(c);
      stream.getAudioTracks().forEach((t) => (t.enabled = false));
      return stream;
    };
  });
  await page.goto("/check");
  await button(page, "Start").click();
  await button(page, "Record my hello").click();
  await expect(heading(page)).toHaveText("We did not hear you", { timeout: 10_000 });
  await expect(button(page, "Say hello again")).toBeVisible();
});

for (const [name, state, message, title, help] of [
  ["NotAllowedError", "denied", "", "The camera or microphone is blocked", /web address/],
  ["NotAllowedError", "prompt", "", "The question was closed", /choose Allow/],
  [
    "NotAllowedError",
    "granted",
    "Permission denied by system",
    "Your device is saying no",
    /Privacy/,
  ],
  ["NotFoundError", undefined, "", "We found no camera or microphone", /cable/],
  [
    "NotReadableError",
    undefined,
    "",
    "Another app is using your camera and microphone",
    /Close other calls/,
  ],
] as const) {
  test(`says what to do: ${title}`, async ({ page }) => {
    await refuse(page, name, state, message);
    await page.goto("/check");
    await button(page, "Start").click();
    await expect(heading(page)).toHaveText(title);
    await expect(page.locator(".check .practice-side")).toContainText(help);
    await expect(button(page, "Try again")).toBeVisible();
  });
}

test("no camera is fine: the sound is still checked", async ({ page }) => {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) =>
      c?.video ? Promise.reject(new DOMException("", "NotFoundError")) : real(c);
  });
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(page.getByText("We found no camera")).toBeVisible();
  await button(page, "Record my hello").click();
  await button(page, "Play my hello").click({ timeout: 10_000 });
  await button(page, "Yes").click({ timeout: 10_000 });
  await expect(heading(page)).toHaveText("Your sound works");
});

test("a browser that cannot record or has no camera access still gets an answer", async ({
  page,
}) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "MediaRecorder"));
  await page.goto("/check");
  await button(page, "Start").click();
  await button(page, "The bar moves").click();
  await expect(page.getByText("We could not play it back in this browser")).toBeVisible();
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "mediaDevices", { value: undefined }),
  );
  await page.reload();
  await button(page, "Start").click();
  await expect(heading(page)).toHaveText("Open this in your browser");
  await expect(button(page, "Copy the link")).toBeVisible();
});

test("a hello that cannot be played says what was checked", async ({ page }) => {
  await page.addInitScript(() => {
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = () => make(new Blob(["not a film"], { type: "video/mp4" }));
  });
  await page.goto("/check");
  await button(page, "Start").click();
  await button(page, "Record my hello").click();
  await expect(heading(page)).toHaveText("Your camera and sound work", { timeout: 10_000 });
  await expect(page.getByText("We could not play it back in this browser")).toBeVisible();
});

test("each step passes accessibility checks", async ({ page }) => {
  const clean = async () => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  };
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(button(page, "Record my hello")).toBeVisible();
  await clean();
  await button(page, "Record my hello").click();
  await expect(button(page, "Play my hello")).toBeVisible({ timeout: 10_000 });
  await clean();
  await refuse(page, "NotAllowedError", "denied");
  await page.reload();
  await button(page, "Start").click();
  await expect(button(page, "Try again")).toBeVisible();
  await clean();
  // Nothing is wider than a small phone.
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

/** One device answers and the other fails, with the stored permissions a browser would report. */
async function oneFails(
  page: Page,
  what: "audio" | "video",
  name: string,
  states: { camera: PermissionState; microphone: PermissionState },
) {
  await page.addInitScript(
    ({ what, name, states }) => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = (c) =>
        c?.[what] ? Promise.reject(new DOMException("", name)) : real(c);
      navigator.permissions.query = async (q) =>
        ({ state: states[q.name as unknown as "camera"] }) as PermissionStatus;
    },
    { what, name, states },
  );
}

test("a blocked microphone is named, and pressing Try again is not the only advice", async ({
  page,
}) => {
  await oneFails(page, "audio", "NotAllowedError", { camera: "prompt", microphone: "denied" });
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(heading(page)).toHaveText("The microphone is blocked");
  await expect(page.locator(".check-steps li")).toHaveCount(3);
  await expect(button(page, "Check only my sound")).toHaveCount(0);
});

test("a browser that never asks again gets the steps the second time", async ({ page }) => {
  await refuse(page, "NotAllowedError", "prompt");
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(heading(page)).toHaveText("The question was closed");
  await button(page, "Try again").click();
  await expect(page.locator(".check-steps li")).toHaveCount(3);
});

test("a blocked camera is never called missing, and is checked after the sound", async ({
  page,
}) => {
  await oneFails(page, "video", "NotAllowedError", { camera: "denied", microphone: "granted" });
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(heading(page)).toHaveText("The camera is blocked");
  await button(page, "Check only my sound").click();
  await expect(page.getByText("Your camera comes after.")).toBeVisible();
  await button(page, "Record my hello").click();
  await button(page, "Play my hello").click({ timeout: 10_000 });
  await button(page, "Yes").click({ timeout: 10_000 });
  await expect(page.getByText("your camera is still blocked")).toBeVisible();
  await button(page, "Now my camera").click();
  await expect(heading(page)).toHaveText("The camera is blocked");
});

test("a microphone in use is not blamed on the camera", async ({ page }) => {
  await oneFails(page, "audio", "NotReadableError", { camera: "granted", microphone: "granted" });
  await page.goto("/check");
  await button(page, "Start").click();
  await expect(heading(page)).toHaveText("Another app is using your microphone");
});

test("a yes given to a hidden page does not turn the camera on", async ({ page }) => {
  await watchDevices(page);
  await page.goto("/check");
  await page.evaluate(() => {
    const now = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async (c) => {
      const stream = await now(c);
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      return stream;
    };
  });
  await button(page, "Start").click();
  await expect.poll(() => asked(page)).toBe(1);
  await expect(button(page, "Start")).toBeVisible();
  await expect.poll(() => running(page)).toBe(0);
});

test("playing that is interrupted can be started again", async ({ page }) => {
  await page.goto("/check");
  await button(page, "Start").click();
  await button(page, "Record my hello").click();
  await button(page, "Play my hello").click({ timeout: 10_000 });
  await expect(button(page, "Playing")).toBeVisible();
  await page.locator(".check video").evaluate((v: HTMLVideoElement) => v.pause());
  await button(page, "Play my hello").click();
  await expect(heading(page)).toHaveText("Did you hear yourself?", { timeout: 10_000 });
});
