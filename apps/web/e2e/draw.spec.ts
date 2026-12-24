import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/** "Pass the pen" (D-044): a drawing that travels inside a link. */

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function drawLine(page: Page, board: Locator, y: number) {
  await board.scrollIntoViewIfNeeded();
  const box = (await board.locator("svg.drawing").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++)
    await page.mouse.move(box.x + box.width * (0.72 + i * 0.015), box.y + box.height * y + i);
  await page.mouse.up();
}

/** Copying and sharing differ by device, so the test takes the link from whichever is used. */
async function catchLinks(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sentLink: string };
    navigator.share = async (d) => void (w.sentLink = d!.url!);
    navigator.clipboard.writeText = async (t) => void (w.sentLink = t);
  });
}
const sentLink = (page: Page) =>
  page.evaluate(() => (window as unknown as { sentLink: string }).sentLink);

test("a drawing goes to a friend and comes back, and no server sees it", async ({ browser }) => {
  const one = await (await browser.newContext()).newPage();
  const two = await (await browser.newContext()).newPage();
  const requests: string[] = [];
  for (const page of [one, two]) {
    await catchLinks(page);
    page.on("request", (r) => requests.push(`${r.url()} ${r.postData() ?? ""}`));
  }

  await one.goto("/");
  const end = one.locator(".keepsake");
  await drawLine(one, end, 0.7);
  await end.getByRole("button", { name: "Send it to someone" }).click();
  await expect(end.getByText(/Link copied\.|Sent\./)).toBeVisible();
  const link = await sentLink(one);
  expect(link).toContain("/draw#");

  await two.goto(link);
  await expect(two.getByRole("heading", { level: 1 })).toHaveText("Someone drew this for you.");
  await expect(two.getByRole("heading", { level: 1 })).toHaveText("Your turn. Add something.");
  await expect(two.locator(".pen-guest")).toHaveCount(1);
  await expect(two.getByRole("button", { name: "Pass it back" })).toHaveCount(0);
  await drawLine(two, two.locator(".keepsake"), 0.85);
  await two.getByRole("button", { name: "Pass it back" }).click();
  const back = await sentLink(two);

  // Back with the first person: everything in a link is green, whoever made it.
  await one.goto(back);
  await expect(one.getByRole("heading", { level: 1 })).toHaveText("Your turn. Add something.");
  await expect(one.locator(".pen-ink path")).toHaveCount(2);
  await expect(one.locator(".pen-guest")).toHaveCount(2);

  const codes = [link, back].map((l) => l.split("#")[1]!);
  expect(requests.filter((r) => codes.some((c) => r.includes(c)))).toEqual([]);
  await one.context().close();
  await two.context().close();
});

test("a broken link says so, and still lets people draw", async ({ page }) => {
  await catchLinks(page);
  await page.goto("/draw#AQFUBJ8CKw");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link is not whole.");
  await drawLine(page, page.locator(".keepsake"), 0.7);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Send it to someone" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Shade" })).toHaveCount(0);

  // The pen by keyboard: down, along, up.
  const pen = page.getByRole("application", { name: /^Pen, lifted/ });
  await pen.press("Space");
  const drawing = page.getByRole("application", { name: /^Pen, drawing/ });
  for (const key of ["ArrowRight", "ArrowRight", "Shift+ArrowUp"]) await drawing.press(key);
  await drawing.press("Space");
  await expect(page.locator(".pen-ink path")).toHaveCount(1);
  await page.getByRole("button", { name: "Send it to someone" }).click();
  expect(await sentLink(page)).toContain("/draw#");
  const axe = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(axe.violations).toEqual([]);
});

test("drawing stops the replay, and the new line stays", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await catchLinks(page);
  // 60 lines of 2 points, so the replay takes a while.
  await page.goto(`/draw#${madeUp(60)}`);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Someone drew this for you.");
  await drawLine(page, page.locator(".keepsake"), 0.7);
  await expect(heading).toHaveText("Pass it back.");
  await expect(page.locator(".pen-ink path")).toHaveCount(61);
  await expect(page.getByText("60 pen lines")).toBeAttached();
  await page.context().close();
});

test("a full drawing offers a new one", async ({ page }) => {
  await catchLinks(page);
  await page.goto(`/draw#${madeUp(120)}`);
  await drawLine(page, page.locator(".keepsake"), 0.7);
  await page.getByRole("button", { name: "Pass it back" }).click();
  await page.getByRole("button", { name: "Start a new one" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Draw something for someone.");
  expect(new URL(page.url()).hash).toBe("");
});

test("a shared drawing has its own picture in a chat", async ({ page, request }) => {
  await page.goto("/draw");
  const picture = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(picture).toContain("/media/previews/drawing.png");
  const got = await request.get(new URL(picture!).pathname);
  expect(got.headers()["content-type"]).toBe("image/png");
});

/** A link with short lines, one below the other. */
function madeUp(lines: number): string {
  const bytes = [1, 0, 0, lines];
  for (let i = 0; i < lines; i++) bytes.push(2, 1, 100, 0, 60 + i, 160, 127);
  return Buffer.from(bytes).toString("base64url");
}

test("an empty page shows what it is for, and the pen takes over at once", async ({ page }) => {
  await catchLinks(page);
  await page.goto("/draw");
  const board = page.locator(".keepsake-board");
  await expect(board.locator(".pen-ink path").first()).toBeAttached();
  await drawLine(page, page.locator(".keepsake"), 0.3);
  // Only the visitor's own line is left, and only that is sent.
  await expect(board.locator(".pen-ink path")).toHaveCount(1);
  await page.getByRole("button", { name: "Send it to someone" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This is what they will see.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Draw something for someone.");
  await expect(board.locator(".pen-guest")).toHaveCount(0);
  await page.goto(await sentLink(page));
  await expect(page.locator(".pen-guest")).toHaveCount(1);
});

test("a folded page stays covered until the friend has drawn the rest", async ({ page }) => {
  await catchLinks(page);
  await page.goto("/draw");
  const title = page.getByRole("heading", { level: 1 });
  const flap = page.locator(".fold-flap");
  const fold = page.getByRole("button", { name: "Fold it: they finish it" });
  await fold.click();
  await expect(fold).toHaveAttribute("aria-pressed", "true");
  await expect(title).toHaveText("You draw the top half.");
  await drawLine(page, page.locator(".keepsake"), 0.3);
  await page.getByRole("button", { name: "Send it to someone" }).click();
  await expect(flap).toHaveAttribute("data-on", "true");
  await expect(title).toHaveText("This is what they will see.");
  const link = await sentLink(page);

  await page.goto(link);
  await page.reload();
  await expect(title).toHaveText("Finish this drawing.");
  await expect(flap).toBeVisible();
  await expect(page.getByText("The top half of this page is folded away.")).toBeAttached();
  const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(scan.violations).toEqual([]);
  await drawLine(page, page.locator(".keepsake"), 0.8);
  await page.getByRole("button", { name: "Unfold it", exact: true }).click();
  await expect(title).toHaveText("Look what you two made.");
  await expect(flap).toBeHidden();
  await page.getByRole("button", { name: "Send it back" }).click();

  // It goes back open: there is nothing left to hide.
  await page.goto(await sentLink(page));
  await page.reload();
  await expect(title).toHaveText("Your turn. Add something.");
  await expect(page.locator(".pen-guest")).toHaveCount(2);
});

test("opening a folded page twice over does not send it", async ({ page }) => {
  await catchLinks(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/draw");
  await page.getByRole("button", { name: "Fold it: they finish it" }).click();
  await drawLine(page, page.locator(".keepsake"), 0.3);
  await page.getByRole("button", { name: "Send it to someone" }).click();
  // The pen works again at once, also under the flap that is only shown.
  await expect(page.locator(".fold-flap")).toHaveAttribute("data-on", "true");
  await drawLine(page, page.locator(".keepsake"), 0.2);
  await expect(page.locator(".keepsake-board .pen-ink path")).toHaveCount(2);
  const link = await sentLink(page);

  // In the same tab, only the part after the # changes. Back still brings the drawing.
  await page.evaluate((l) => void (window.location.href = l), link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Finish this drawing.");
  await page.getByRole("banner").getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Meetings, whiteboards/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Finish this drawing.");

  await drawLine(page, page.locator(".keepsake"), 0.8);
  await page.getByRole("button", { name: "Unfold it", exact: true }).dblclick();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Look what you two made.");
  await page.waitForTimeout(300);
  await expect(page.getByText(/Link copied\.|Sent\./)).toHaveCount(0);
});
