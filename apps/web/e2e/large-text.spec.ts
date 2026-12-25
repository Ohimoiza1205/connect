import { chromium, expect } from "@playwright/test";
import { test } from "./test";

// Many people set their browser to larger text. Every size on the website follows that setting,
// and nothing is cut off or runs out of the page (WCAG 1.4.4 and 1.4.10).
const pages = [
  "/",
  "/help",
  "/check",
  "/draw",
  "/practice",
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
    await page.goto("/products/classroom");
    const frame = (await page.locator(".marking").boundingBox())!;
    for (const cell of await page.locator(".marking td, .marking-work p").all()) {
      const box = (await cell.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
    }
    await page.goto("/");
    await page.getByRole("button", { name: "Family", exact: true }).first().click();
    await page.getByRole("button", { name: "Homework", exact: true }).click();
    const work = page.locator('.stage:visible[data-stop="2"]');
    const [board, side] = await Promise.all([
      work.locator(".stage-board").boundingBox(),
      work.locator(".stage-side").boundingBox(),
    ]);
    const apart =
      board!.x + board!.width <= side!.x ||
      board!.y + board!.height <= side!.y + 1 ||
      side!.y + side!.height <= board!.y + 1;
    expect(apart).toBe(true);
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

test("the site grows with a large monitor, and with the size chosen in Settings", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "large screens only");
  const share = () =>
    page
      .locator("header nav, header > div")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width / innerWidth);
  await page.setViewportSize({ width: 2560, height: 1300 });
  await page.goto("/");
  expect(await share()).toBeGreaterThan(0.65);
  const size = () =>
    page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(await size()).toBeCloseTo(22, 0);
  await page.evaluate(() => document.documentElement.classList.add("letters-larger"));
  expect(await size()).toBeCloseTo(28.6, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("a phone held sideways shows what a page is about and what to do", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phones only");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Start a meeting" }).first()).toBeInViewport({
    ratio: 1,
  });
  await page.goto("/draw");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  const board = await page.locator(".keepsake-board").boundingBox();
  expect(board!.height).toBeLessThan(390 - 60);
});

// The smallest phones with the largest text: samples stack instead of running off the side.
test("nothing runs off a very small phone with text at 200%", async ({ baseURL }, info) => {
  test.skip(info.project.name !== "phone", "one size of screen, whatever the project");
  const { executablePath } = info.project.use.launchOptions ?? {};
  const browser = await chromium.launch({
    executablePath,
    args: ["--blink-settings=defaultFontSize=32"],
  });
  const page = await browser.newPage({ baseURL, viewport: { width: 320, height: 640 } });
  for (const path of pages) {
    await page.goto(path);
    const over = await page.evaluate(() =>
      [...document.querySelectorAll("main *, header *, footer *")]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width > 1 && box.right > window.innerWidth + 1 && !el.closest("svg, .sr-only");
        })
        .map((el) => `${el.tagName} ${el.className} ${el.textContent!.slice(0, 30)}`),
    );
    expect(over, path).toEqual([]);
  }
  await browser.close();
});
