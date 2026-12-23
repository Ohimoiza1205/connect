import { chromium, expect, test } from "@playwright/test";

// Many people set their browser to larger text. Every size on the website follows that setting,
// and nothing is cut off or runs out of the page (WCAG 1.4.4 and 1.4.10).
const pages = [
  "/",
  "/help",
  "/check",
  "/draw",
  "/security",
  "/features",
  "/about",
  "/contact",
  "/status",
  "/accessibility",
  "/sign-up",
  "/sign-in",
  "/legal/privacy",
];

for (const percent of [150, 200]) {
  test(`the website works with text at ${percent}%`, async ({ baseURL }, info) => {
    const { executablePath } = info.project.use.launchOptions ?? {};
    const size = (16 * percent) / 100;
    const browser = await chromium.launch({
      executablePath,
      args: [`--blink-settings=defaultFontSize=${size}`],
    });
    const page = await browser.newPage({ baseURL, viewport: info.project.use.viewport });
    for (const path of pages) {
      await page.goto(path);
      const seen = await page.evaluate(() => {
        const small: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>("main *, header *, footer *")) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
          const box = el.getBoundingClientRect();
          // Words in a drawing scale with the drawing, and labels on faces with the picture.
          if (!own || box.width < 2 || el.closest("svg, .sr-only, .stage, .door, .demo, .views"))
            continue;
          if (parseFloat(getComputedStyle(el).fontSize) < 18)
            small.push(el.textContent!.slice(0, 40));
        }
        return {
          root: parseFloat(getComputedStyle(document.documentElement).fontSize),
          over: document.documentElement.scrollWidth - window.innerWidth,
          small,
        };
      });
      expect(seen, path).toEqual({ root: size, over: 0, small: [] });
    }
    await page.goto("/help");
    // The practice message grows instead of hiding its link.
    const link = page.getByRole("button", { name: /sun-dayc-all/ });
    const [a, b] = await Promise.all([
      link.boundingBox(),
      page.locator(".practice-picture").boundingBox(),
    ]);
    expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y + b!.height);
    // Samples keep their words inside their frame, and their parts beside each other.
    await page.goto("/features");
    const frame = (await page.locator(".marking").boundingBox())!;
    for (const cell of await page.locator(".marking td, .marking-work p").all()) {
      const box = (await cell.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
    }
    await page.goto("/");
    const work = page.locator('.stage:not([data-wide])[data-stop="2"]').first();
    // Where the board is pinned to the top of a phone, there is no second one here.
    if (await work.locator(".stage-board").isVisible()) {
      const [board, side] = await Promise.all([
        work.locator(".stage-board").boundingBox(),
        work.locator(".stage-side").boundingBox(),
      ]);
      const apart =
        board!.x + board!.width <= side!.x ||
        board!.y + board!.height <= side!.y + 1 ||
        side!.y + side!.height <= board!.y + 1;
      expect(apart).toBe(true);
    }
    await page
      .getByLabel(/Someone invited you/)
      .first()
      .fill("abc-defg-hij");
    const join = page.getByRole("button", { name: "Join", exact: true }).first();
    await join.scrollIntoViewIfNeeded();
    await expect(join).toBeInViewport({ ratio: 0.95 });
    await browser.close();
  });
}
