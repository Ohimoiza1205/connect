/**
 * Makes the small pictures of the ready-made lessons (public/media/lessons) from the lessons
 * themselves. Run it again after changing the first slide of one in src/lib/board/lessons.ts:
 *
 *   npm run lessons:pictures -w @connect/web -- http://localhost:3000 cookie.json
 *
 * It needs the running app and the whiteboard server, and a signed-in session as Playwright saves
 * it (context.storageState). Give the names of lessons after that to make only those.
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const [base, session, ...only] = process.argv.slice(2);
if (!base || !session) throw new Error("Give the address of the app and a session file.");
const out = path.join(import.meta.dirname, "..", "public", "media", "lessons");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
});
const context = await browser.newContext({
  storageState: session,
  viewport: { width: 1304, height: 816 },
});
const page = await context.newPage();
await page.goto(`${base}/boards`);
const all = await page
  .locator('img[src^="/media/lessons/"]')
  .evaluateAll((list) => list.map((i) => /lessons\/(.+)\.webp/.exec(i.src)[1]));
for (const id of only.length > 0 ? only : all) {
  await page.goto(`${base}/boards`);
  await page.locator(`button:has(img[src="/media/lessons/${id}.webp"])`).click();
  await page.waitForFunction(
    () => Number(document.querySelector("[data-board-canvas]")?.dataset.elements) > 10,
  );
  await page.getByRole("button", { name: "Together", exact: true }).click();
  await page.getByRole("button", { name: "Present" }).click();
  await page.waitForTimeout(800);
  // The slide stands in the middle, above the bar with the arrows. Its edge stays outside.
  const shot = await page.screenshot({ clip: { x: 16, y: 16, width: 1272, height: 712 } });
  await sharp(shot)
    .resize(640, 360, { fit: "fill" })
    .webp({ quality: 82 })
    .toFile(path.join(out, `${id}.webp`));
  console.log(id);
}
await browser.close();
