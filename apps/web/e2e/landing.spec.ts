import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("home page (D-036)", () => {
  test("the product film plays, pauses and jumps to a chapter", async ({ page }) => {
    await page.goto("/");
    const pause = page.getByRole("button", { name: "Pause the film" });
    await expect(pause).toBeVisible();
    await pause.click();
    await expect(page.getByRole("button", { name: "Play the film" })).toBeVisible();

    const share = page.getByRole("button", { name: "Share and mark up" });
    await share.click();
    await expect(share).toHaveAttribute("aria-current", "step");
  });

  test("with reduced motion the film waits on a still frame", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Play the film" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Work it out together" })).toHaveAttribute(
      "aria-current",
      "step",
    );
  });

  test("the meeting demo makes a sample link and switches views", async ({ page }) => {
    await page.goto("/#meet");
    await page.getByRole("button", { name: "New meeting" }).click();
    await expect(page.getByText("Your meeting link (sample):")).toBeVisible();
    const speaker = page.getByRole("radio", { name: "speaker" });
    await speaker.click();
    await expect(speaker).toHaveAttribute("aria-checked", "true");
  });

  test("the assignment preview toggles", async ({ page }) => {
    await page.goto("/#classroom");
    const toggle = page.getByRole("switch", { name: "Mark as handed in" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  test("the handwriting font is served from our own site", async ({ request }) => {
    const res = await request.get(
      "/vendor/excalidraw/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2",
    );
    expect(res.status()).toBe(200);
  });
});

test.describe("404 page (D-036)", () => {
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
