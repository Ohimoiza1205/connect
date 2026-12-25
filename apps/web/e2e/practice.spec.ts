import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./test";

/** A practice call made for one person (website round 28). Names and drawing stay in the link. */

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

async function catchLinks(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sentLink: string };
    navigator.share = async (d) => void (w.sentLink = d!.url!);
    navigator.clipboard.writeText = async (t) => void (w.sentLink = t);
  });
}
async function make(page: Page, to: string, from: string, draw = true) {
  await page.goto("/practice");
  await page.getByLabel(/Who is it for/).fill(to);
  await page.getByLabel(/Your name/).fill(from);
  if (draw) {
    const board = page.locator(".practice-make svg.drawing");
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.mouse.down();
    for (let i = 1; i <= 15; i++)
      await page.mouse.move(box.x + box.width * (0.3 + i * 0.02), box.y + box.height * 0.4 + i * 3);
    await page.mouse.up();
    await expect(page.locator(".practice-make .pen-ink path")).toHaveCount(1);
  }
}
async function send(page: Page, to: string) {
  await page.getByRole("button", { name: `Send it to ${to}` }).click();
  await expect(page.getByText(/Link copied\.|Sent\./)).toBeVisible();
  return page.evaluate(() => (window as unknown as { sentLink: string }).sentLink);
}

test("somebody finds a drawing inside their practice call, and no server learns a name", async ({
  browser,
}) => {
  const one = await (await browser.newContext()).newPage();
  const two = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  const requests: string[] = [];
  for (const page of [one, two]) {
    await catchLinks(page);
    page.on("request", (r) => requests.push(`${r.url()} ${r.postData() ?? ""}`));
  }
  await make(one, "Grandpa", "Zaneta");
  const link = await send(one, "Grandpa");

  // A chat can leave a full stop at the end of a link.
  await two.goto(`${link}.`);
  await expect(h1(two)).toHaveText("Grandpa, a practice call from Zaneta");
  await two.getByRole("button", { name: /sun-dayc-all/ }).click();
  await two.getByLabel("Your name").fill("Kofi");
  await two.getByRole("button", { name: "Ask to join" }).click();
  const drawing = two.getByRole("img", { name: "A drawing by Zaneta" });
  await expect(drawing).toBeVisible();
  await expect(two.locator(".pen-guest")).toHaveCount(1);
  const [a, b] = [await drawing.boundingBox(), await two.locator(".practice-you").boundingBox()];
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x + 1);
  const { violations } = await new AxeBuilder({ page: two }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);
  await two.getByRole("button", { name: "Leave" }).click();
  await expect(two.getByRole("heading", { name: "You are ready for Zaneta." })).toBeVisible();

  const code = link.split("#")[1]!;
  for (const r of requests) {
    expect(r).not.toContain(code);
    expect(r).not.toMatch(/Zaneta|Grandpa/);
  }
});

test("the address changing never loses the page it belongs to", async ({ page }) => {
  await catchLinks(page);
  await make(page, "Dad", "Ama", false);
  const first = await send(page, "Dad");
  await page.getByLabel(/Your name/).fill("Ben");
  const second = await send(page, "Dad");

  await page.goto("/help");
  await page.goto(first);
  await expect(h1(page)).toHaveText("Dad, a practice call from Ama");
  // "Skip to content" is not a link from somebody.
  await page.locator('a[href="#main"]').first().press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  await expect(h1(page)).toHaveText("Dad, a practice call from Ama");
  await page.getByRole("button", { name: /sun-dayc-all/ }).click();
  await expect(page.getByLabel("Your name")).toBeVisible();

  // Another link in the same tab starts from the beginning.
  await page.evaluate((l) => window.location.assign(l), second);
  await expect(h1(page)).toHaveText("Dad, a practice call from Ben");
  await expect(page.getByRole("button", { name: /sun-dayc-all/ })).toBeVisible();

  // Our own link to this page opens an empty one, and Back returns.
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: /practice call/i })
    .click();
  await expect(h1(page)).toHaveText("Send a practice call");
  await expect(page).toHaveURL(/\/practice$/);
  await page.goBack();
  await expect(h1(page)).toHaveText("Dad, a practice call from Ben");

  await page.goto("/practice#nonsense");
  await expect(h1(page)).toHaveText("This link is incomplete");
});

test("looking first keeps what was made, also with the browser's Back", async ({ page }) => {
  await page.goto("/help");
  await make(page, "Mum & Dad", "J.R.");
  const see = page.getByRole("button", { name: "See it first" });
  for (const back of ["button", "browser"]) {
    await see.click();
    await expect(h1(page)).toHaveText("Mum & Dad, a practice call from J.R.");
    if (back === "button") await page.getByRole("button", { name: "Back to making it" }).click();
    else await page.goBack();
    await expect(h1(page)).toHaveText("Send a practice call");
    await expect(page.getByLabel(/Who is it for/)).toHaveValue("Mum & Dad");
    await expect(page.locator(".practice-make .pen-ink path")).toHaveCount(1);
    await expect(see).toBeFocused();
  }
});

test("a missing name is asked for", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Send it" }).click();
  await expect(page.getByLabel(/Who is it for/)).toBeFocused();
  await expect(page.getByText("Type what you call them.")).toBeVisible();
  await page.getByLabel(/Who is it for/).fill("Connect");
  await expect(page.getByText("Only letters, please, and a name of a person.")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);
});

test("typing is left alone, and Forward never takes the form away", async ({ page }) => {
  await page.goto("/help");
  await make(page, "Aunt Bea", "Mia", false);
  const to = page.getByLabel(/Who is it for/);
  await to.evaluate((el: HTMLInputElement) => el.setSelectionRange(4, 4));
  await to.focus();
  await to.evaluate((el: HTMLInputElement) => el.setSelectionRange(4, 4));
  await page.keyboard.type("3i");
  await expect(to).toHaveValue("Aunt3i Bea");
  await page.getByLabel(/Your name/).focus();
  await expect(to).toHaveValue("Aunti Bea");

  await page.getByRole("button", { name: "See it first" }).click();
  await page.goBack();
  await to.fill("");
  await page.goForward();
  await to.pressSequentially("Bob");
  await expect(to).toHaveValue("Bob");

  // Another page of the site and back: nothing is lost.
  await page.getByRole("link", { name: "Start here" }).click();
  await expect(page).toHaveURL(/help/);
  await page.goBack();
  await expect(to).toHaveValue("Bob");
});

test("on Pass the pen, skipping to the content keeps the drawing too", async ({ page }) => {
  await catchLinks(page);
  await page.goto("/draw#broken");
  await expect(h1(page)).toContainText(/link/i);
  const before = await h1(page).textContent();
  await page.locator('a[href="#main"]').first().press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  await expect(h1(page)).toHaveText(before!);
});
