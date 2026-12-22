import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("home page (D-041, D-042)", () => {
  test("the join box explains a bad code and opens a meeting link", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("textbox", { name: "Meeting code or link" });
    await box.fill("hello");
    await page.getByRole("button", { name: "Join", exact: true }).click();
    await expect(
      page.getByText("Enter a meeting link, or a code like abc-defg-hij."),
    ).toBeVisible();
    await box.fill("https://example.test/m/ABC-DEFG-HIJ");
    await page.getByRole("button", { name: "Join", exact: true }).click();
    await expect(page).toHaveURL(/\/m\/abc-defg-hij$/);
  });

  test("stays light when the system is dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const bg = await page
      .locator("main")
      .evaluate((el) => getComputedStyle(el.parentElement as HTMLElement).backgroundColor);
    expect(bg).toBe("rgb(255, 255, 255)");
  });

  test("product pictures are described as single images", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("img", { name: /before joining a meeting/, includeHidden: true }).first(),
    ).toBeAttached();
    await expect(
      page.getByRole("img", { name: /shared whiteboard/, includeHidden: true }).first(),
    ).toBeAttached();
    await expect(
      page.getByRole("img", { name: /class page for Year 7 Maths/, includeHidden: true }).first(),
    ).toBeAttached();
  });

  test("the sample call plays real people, can be paused and pins a person (D-042)", async ({
    page,
  }) => {
    await page.goto("/");
    const pause = page.getByRole("button", { name: "Pause video" });
    await expect(pause).toBeVisible();
    const first = page.locator("video").first();
    await expect
      .poll(() => first.evaluate((v: HTMLVideoElement) => !v.paused && v.readyState > 1))
      .toBe(true);
    await pause.click();
    await expect(page.getByRole("button", { name: "Play video" })).toBeVisible();
    await expect.poll(() => first.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByRole("button", { name: "Pin Mei to the main view" }).click();
    await expect(page.getByRole("button", { name: "Unpin Mei" })).toBeVisible();
  });

  test("with reduced motion the people stay still", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Play video" })).toBeVisible();
    await page.waitForTimeout(800);
    const playing = await page
      .locator("video")
      .evaluateAll((vs) => vs.filter((v) => !(v as HTMLVideoElement).paused).length);
    expect(playing).toBe(0);
  });

  test("the demos work: admit from the lobby and open breakout rooms", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Admit" }).click();
    await expect(page.getByText("Ana joined", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Open rooms" }).click();
    await expect(page.getByRole("button", { name: "Bring everyone back" })).toBeVisible();
    const sw = page.getByRole("switch", { name: "Noise suppression" });
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "false");
  });

  test("photos and clips are served from our own site", async ({ request }) => {
    for (const path of ["/media/people/8685438.mp4", "/media/photos/7014805.webp"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
    }
  });

  test("the handwriting font is served from our own site", async ({ request }) => {
    const res = await request.get(
      "/vendor/excalidraw/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2",
    );
    expect(res.status()).toBe(200);
  });
});

test.describe("404 page (D-037, light since D-041)", () => {
  test("answers 404 and reconnects from the keyboard button", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("We lost the connection.");
    await page.getByRole("button", { name: "Reconnect for me" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Back online.");
    await expect(page.getByRole("link", { name: "Take me home" })).toBeFocused();
  });

  test("dragging the dot into the ring reconnects", async ({ page, isMobile }) => {
    test.skip(isMobile, "mouse drag; phones use touch, covered by the button test");
    await page.goto("/no-such-page");
    const dot = page.getByRole("button", { name: "Put the dot back into the ring" });
    await page.waitForTimeout(400);
    const box = await dot.boundingBox();
    const ring = await page.locator('svg[viewBox="6 6 52 52"]').boundingBox();
    if (!box || !ring) throw new Error("layout missing");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(ring.x + (44 / 52) * ring.width, ring.y + (26 / 52) * ring.height, {
      steps: 20,
    });
    await page.mouse.up();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Back online.");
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
