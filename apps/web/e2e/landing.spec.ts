import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("home page (D-041)", () => {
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
      page.getByRole("img", { name: /A Connect meeting in gallery view/ }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: /shared whiteboard/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /class page for Year 7 Maths/ })).toBeVisible();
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
