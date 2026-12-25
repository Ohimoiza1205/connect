import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 960;

/** The sample as the visitor sees it: one frame, whatever tab is chosen. */
const stage = (page: Page) => page.locator(".stage:visible");

const TABS = ["Call", "Whiteboard", "Homework", "Feedback"];
/** The sample opens with a team, which has no homework. */
async function openFamily(page: Page) {
  await page.goto("/");
  await stage(page).getByRole("button", { name: "Family" }).click();
}
async function showStep(page: Page, step: number) {
  await page
    .getByRole("group", { name: "Parts of the sample" })
    .getByRole("button", { name: TABS[step]! })
    .click();
  await expect(stage(page)).toHaveAttribute("data-stop", String(step));
}

test.describe("home page (D-079)", () => {
  test("the join box explains a bad code and opens a meeting link", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("textbox", { name: "Someone invited you?" });
    await box.fill("hello");
    await page.getByRole("button", { name: "Join", exact: true }).click();
    await expect(
      page.getByText("This has 5 letters. A meeting code has 10, like abc-defg-hij."),
    ).toBeVisible();
    await expect(box).toHaveValue("hello");
    await box.fill("https://example.test/m/ABC-DEFG-HIJ");
    await page.getByRole("button", { name: "Join", exact: true }).click();
    await expect(page).toHaveURL(/\/m\/abc-defg-hij$/);
  });

  test("what the visitor shades travels from the call to the feedback", async ({ page }) => {
    await openFamily(page);
    const call = stage(page);
    // The other person shades the first half, then leaves the next quarter to the visitor.
    const quarter = call.getByRole("button", { name: "Bottom right quarter, shade" });
    await expect(call.getByRole("button", { pressed: true, name: /quarter/ })).toHaveCount(2);
    await quarter.click();
    await expect(quarter).toHaveAttribute("aria-pressed", "true");

    await call.getByRole("button", { name: "Leave" }).click();
    await expect(page.getByRole("button", { name: "Whiteboard", exact: true })).toBeFocused();
    await expect(stage(page).getByRole("img", { name: /three quarters shaded/ })).toBeVisible();
    await stage(page)
      .getByRole("button", { name: /Blank board/ })
      .click();
    await expect(stage(page).getByRole("img", { name: /nothing shaded/ })).toBeVisible();

    await showStep(page, 2);
    await stage(page).getByRole("button", { name: "Turn in" }).click();
    await expect(stage(page).getByRole("status")).toHaveText("Turned in");
    await showStep(page, 3);
    await expect(stage(page).getByText(/^Three quarters, clearly shown/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Keep your drawing" })).toBeAttached();
  });

  test("the comment follows what is on the board", async ({ page }) => {
    await openFamily(page);
    const call = stage(page);
    await call.getByRole("button", { name: "Clear" }).click();
    await call.getByRole("button", { name: "Top left quarter, shade" }).click();
    await showStep(page, 3);
    await expect(stage(page).getByText(/^That is one quarter/)).toBeVisible();
  });

  test("the board works from the keyboard and keeps focus", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard");
    await openFamily(page);
    const quarter = stage(page).getByRole("button", { name: "Bottom right quarter, shade" });
    await quarter.focus();
    await page.keyboard.press("Space");
    await expect(quarter).toHaveAttribute("aria-pressed", "true");
    await expect(quarter).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(quarter).toHaveAttribute("aria-pressed", "false");
  });

  test("the pen draws, and the drawing can be saved as a picture", async ({ page }) => {
    await page.goto("/");
    const call = stage(page);
    await call.getByRole("button", { name: "Pen" }).click();
    const board = call.locator(".pen-surface");
    await board.scrollIntoViewIfNeeded();
    const box = await call.locator(".stage-board").boundingBox();
    if (!box) throw new Error("board missing");
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.7);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.8, { steps: 8 });
    await page.mouse.up();
    await expect(call.locator(".pen-ink path")).toHaveCount(1);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save drawing" }).click();
    expect((await download).suggestedFilename()).toBe("my-connect-drawing.png");
  });

  test("a finger draws a whole line without scrolling the page", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch only");
    await page.goto("/");
    const call = stage(page);
    await call.getByRole("button", { name: "Pen" }).click();
    await call.locator(".drawing").scrollIntoViewIfNeeded();
    const box = (await call.locator(".drawing").boundingBox())!;
    const before = await page.evaluate(() => window.scrollY);
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = Math.max(box.y, 80) + 40;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + i, y: y + i * 12 }],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(call.locator(".pen-ink path")).toHaveCount(1);
    const line = (await call.locator(".pen-ink path").boundingBox())!;
    expect(line.height).toBeGreaterThan(100);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test("finishing the drawing makes someone in the call react", async ({ page }) => {
    await openFamily(page);
    const call = stage(page);
    await expect(call.locator("[data-cue]")).toHaveCount(0);
    // Shading before Sam is done must not stop him half way.
    await call.getByRole("button", { name: "Bottom right quarter, shade" }).press("Enter");
    await expect(call.getByRole("button", { pressed: true, name: /quarter/ })).toHaveCount(3);
    await expect(call.locator('[data-cue="true"]')).toHaveCount(1);
  });

  test("the board keeps its size and has no lines of its own while someone draws", async ({
    page,
  }) => {
    test.skip(!isWide(page), "one shared stage on wide screens only");
    await openFamily(page);
    const call = stage(page);
    const board = call.locator("svg.drawing");
    // Pressing something further down must not scroll the page between the two measurements.
    await call.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const before = (await board.boundingBox())!;
    await call.getByRole("button", { name: "Bottom right quarter, shade" }).click();
    await expect(call.locator('[data-cue="true"]')).toHaveCount(1);
    await call.getByRole("button", { name: "Pen" }).click();
    await page.mouse.move(before.x + before.width * 0.75, before.y + before.height * 0.8);
    await page.mouse.down();
    await page.mouse.move(before.x + before.width * 0.85, before.y + before.height * 0.8);
    await page.mouse.up();
    await page.waitForTimeout(800);
    expect(await board.boundingBox()).toEqual(before);
    // Browsers outline a clicked SVG shape unless told not to.
    await expect(call.locator(".pen-surface")).toHaveCSS("outline-style", "none");
  });

  test("a team skips the homework and goes on to the last board", async ({ page }) => {
    await page.goto("/");
    await expect(stage(page).getByText("Friday lunch")).toBeVisible();
    await expect(page.getByRole("button", { name: "Homework", exact: true })).toHaveCount(0);
    await stage(page).getByRole("button", { name: "Leave" }).click();
    await stage(page).getByRole("button", { name: "Draw on it" }).click();
    await expect(page.locator("#closing-title")).toBeInViewport();
    await expect(page.locator("#closing-title")).toBeFocused();
  });

  test("keyboard focus is never hidden behind the header", async ({ page }) => {
    await page.goto("/");
    await page.locator("#main").evaluate((el) => {
      el.tabIndex = -1;
      el.focus();
    });
    const hidden: string[] = [];
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 34; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(40);
        const covered = await page.evaluate(() => {
          const el = document.activeElement;
          if (!(el instanceof HTMLElement) || !el.closest(".showcase")) return null;
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return top && (el.contains(top) || top.contains(el)) ? null : el.innerText || el.tagName;
        });
        if (covered) hidden.push(`${key}: ${covered}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  test("turning in keeps keyboard focus on what comes next", async ({ page }) => {
    await openFamily(page);
    await showStep(page, 2);
    await stage(page).getByRole("button", { name: "Turn in" }).press("Enter");
    await expect(stage(page).getByRole("button", { name: "See what comes back" })).toBeFocused();
  });

  test("the board at the end is still live and shared with the call", async ({ page }) => {
    await openFamily(page);
    const end = page.locator(".keepsake");
    await expect(end.getByRole("heading", { name: "Draw something" })).toBeVisible();
    await end.getByRole("button", { name: "Shade", exact: true }).click();
    await end.getByRole("button", { name: "Top right quarter, shade" }).press("Enter");
    await expect(end.getByRole("heading", { name: "Keep your drawing" })).toBeVisible();
    await showStep(page, 0);
    await expect(
      stage(page).getByRole("button", { name: "Top right quarter, shade" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("the people change with the conversation, the drawing stays", async ({ page }) => {
    await openFamily(page);
    const call = stage(page);
    await call.getByRole("button", { name: "Bottom right quarter, shade" }).click();
    await call.getByRole("button", { name: "Team" }).click();
    await expect(call.getByText("Friday lunch")).toBeVisible();
    await expect(call.getByText("Daniel")).toBeVisible();
    await expect(call.getByRole("button", { name: "Sushi quarter, shade" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("real people play on video, and one switch pauses everything (WCAG 2.2.2)", async ({
    page,
  }) => {
    await page.goto("/");
    const call = stage(page);
    const playing = () =>
      page
        .locator("video")
        .evaluateAll((vs) => vs.filter((v) => !(v as HTMLVideoElement).paused).length);
    await call.scrollIntoViewIfNeeded();
    await expect.poll(playing).toBeGreaterThan(0);
    await call.getByRole("button", { name: "Pause video" }).click();
    await expect.poll(playing).toBe(0);
    await page.getByRole("heading", { name: "Draw something" }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    expect(await playing()).toBe(0);
  });

  test("with reduced motion no video is even downloaded", async ({ page }) => {
    const clips: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(".mp4")) clips.push(r.url());
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await stage(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    // The film stays: it moves only when somebody asks for it (tested below).
    await expect(page.locator("video:not([aria-label])")).toHaveCount(0);
    expect(clips).toEqual([]);
  });

  test("stays light when the system is dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const bg = await page
      .locator("main")
      .evaluate((el) => getComputedStyle(el.parentElement as HTMLElement).backgroundColor);
    expect(bg).toBe("rgb(255, 255, 255)");
  });

  test("the handwriting font is served from our own site", async ({ request }) => {
    const res = await request.get(
      "/vendor/excalidraw/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2",
    );
    expect(res.status()).toBe(200);
  });
});

test.describe("home page without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("shows the call and no tabs that would do nothing", async ({ page }) => {
    await page.goto("/");
    await expect(stage(page).locator(".stage-board")).toBeVisible();
    await expect(page.locator(".showcase-tabs")).toBeHidden();
    await expect(page.getByRole("textbox", { name: "Someone invited you?" })).toBeVisible();
  });
});

test.describe("samples on the product pages (D-044, D-097)", () => {
  test("rooms open, the pad draws and work is returned", async ({ page }) => {
    await page.goto("/products/meetings");
    await page.getByRole("button", { name: "Open rooms" }).click();
    await expect(page.getByRole("button", { name: "Bring everyone back" })).toBeVisible();

    await page.goto("/products/whiteboard");
    const pad = page.getByRole("group", { name: "An empty board to draw on" });
    await pad.scrollIntoViewIfNeeded();
    const box = await pad.boundingBox();
    if (!box) throw new Error("pad missing");
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 140, box.y + 90, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole("group", { name: "Your drawing, 1 line" })).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(pad).toBeVisible();

    await page.goto("/products/classroom");
    await page.getByRole("button", { name: "Mei" }).click();
    await page.getByRole("group", { name: "Points" }).getByRole("button", { name: "4" }).click();
    await page.getByRole("button", { name: "Return to Mei" }).click();
    await expect(page.getByRole("row", { name: /Mei/ })).toContainText("4/5");
  });

  test("pausing stops the captions too", async ({ page }) => {
    await page.goto("/products/meetings");
    const caption = page.locator(".demo-caption");
    await caption.scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Pause video" }).first().click();
    const before = await caption.innerText();
    await page.waitForTimeout(1200);
    expect(await caption.innerText()).toBe(before);
  });
});

test.describe("404 page (D-037, light since D-041)", () => {
  test("answers 404 and reconnects from the keyboard button", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
    await page.getByRole("button", { name: "Reconnect for me" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reconnected");
    await expect(page.getByRole("link", { name: "Go to Home" })).toBeFocused();
  });

  test("dragging the dot into the ring reconnects", async ({ page, isMobile }) => {
    test.skip(isMobile, "mouse drag; phones use touch, covered by the button test");
    await page.goto("/no-such-page");
    const dot = page.getByRole("button", { name: "Put the dot back into the ring" });
    // On a busy machine the page may not listen to the first drag yet.
    await expect(async () => {
      const box = await dot.boundingBox();
      const ring = await page.locator('svg[viewBox="6 6 52 52"]').boundingBox();
      if (!box || !ring) throw new Error("layout missing");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(ring.x + (44 / 52) * ring.width, ring.y + (26 / 52) * ring.height, {
        steps: 20,
      });
      await page.mouse.up();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reconnected", {
        timeout: 1500,
      });
    }).toPass();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`has no accessibility violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/no-such-page");
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});

test.describe("the film on the home page (D-094)", () => {
  const film = (page: Page) => page.getByLabel("Film: Connect in one minute");
  const state = (page: Page) =>
    film(page).evaluate((v: HTMLVideoElement) => ({
      paused: v.paused,
      muted: v.muted,
      at: v.currentTime,
    }));

  test("it plays by itself, silently, only while it is on screen", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => {
      if (/\/media\/film\/.*\.mp4/.test(r.url())) asked.push(new URL(r.url()).pathname);
    });
    // Below the film: on a phone it is already in the first screen.
    await page.goto("/#start-title");
    await expect(page.locator("#start-title")).toBeInViewport();
    await expect.poll(async () => (await state(page)).paused).toBe(true);
    await film(page).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect((await state(page)).muted).toBe(true);
    const small = (page.viewportSize()?.width ?? 0) <= 768;
    expect(asked[0]).toBe(`/media/film/connect-film${small ? "-small" : ""}.mp4`);
    await page.locator("#start-title").scrollIntoViewIfNeeded();
    await expect.poll(async () => (await state(page)).paused).toBe(true);
  });

  test("it can be paused, and sound comes on only when asked", async ({ page }) => {
    await page.goto("/");
    await film(page).scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Pause the film" }).click();
    await expect.poll(async () => (await state(page)).paused).toBe(true);
    await page.getByRole("button", { name: "Turn the sound on" }).click();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect((await state(page)).muted).toBe(false);
    expect((await state(page)).at).toBeLessThan(4);
    await page.getByRole("button", { name: "Turn the sound off" }).click();
    expect(await state(page)).toMatchObject({ muted: true, paused: false });
  });

  test("with reduced motion it waits for the play button", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await film(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    expect((await state(page)).paused).toBe(true);
    await page.getByRole("button", { name: "Play the film" }).click();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
  });
});
