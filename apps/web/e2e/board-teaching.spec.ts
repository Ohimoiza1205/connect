import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Teaching tools of the whiteboard: practice questions, graphs with sliders, ruler (D-095).
databaseUrl();
test.describe.configure({ timeout: 90_000 });
test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");

const canvas = (page: Page) => page.locator("[data-board-canvas]");
const panel = (page: Page) => page.locator("[data-board-panel]");
const things = async (page: Page) => Number(await canvas(page).getAttribute("data-elements"));
async function openAdd(page: Page, what: string) {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await panel(page).getByRole("button", { name: what, exact: true }).click();
}
async function board(browser: Browser, label: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  await signIn(page, testEmail(label));
  await finishWelcome(page, "Tola Teacher", 3, 1958);
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
  return { ctx, page };
}

test("practice questions get new numbers and go on slides with covered answers", async ({
  browser,
}) => {
  const { page, ctx } = await board(browser, "questions");
  await openAdd(page, "Questions");
  await panel(page).getByLabel("Topic").selectOption({ label: "Electric circuits" });
  await panel(page).getByLabel("How many").selectOption("8");
  const list = panel(page).getByRole("list", { name: "Questions" });
  await expect(list.getByRole("listitem")).toHaveCount(8);
  const before = await list.innerText();
  await panel(page).getByRole("button", { name: "New numbers" }).click();
  expect(await list.innerText()).not.toBe(before);
  await panel(page).getByRole("button", { name: "Add to whiteboard" }).click();
  // Two slides: a frame and a title each, and a number, a question, an answer and a cover for all.
  await expect.poll(() => things(page)).toBe(2 * 2 + 8 * 4);
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  // The choice is still there for the next time.
  await openAdd(page, "Questions");
  await expect(panel(page).getByLabel("How many")).toHaveValue("8");
  await ctx.close();
});

test("a graph with letters moves on the board with its sliders", async ({ browser }, info) => {
  const { page, ctx } = await board(browser, "sliders");
  await openAdd(page, "Graph");
  await panel(page).getByLabel("Curve 1").fill("ax^2 + b");
  await expect(panel(page).getByRole("slider")).toHaveCount(2);
  await panel(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect.poll(() => things(page)).toBe(1);
  // On a phone the panel would hide the graph, so it is opened again.
  if (info.project.name === "phone")
    await page.getByRole("button", { name: "Change graph" }).click();
  const a = panel(page).getByRole("slider", { name: "a" });
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(a).toHaveValue("2");
  // It is on the board without pressing "Change", and still one graph.
  await page.waitForTimeout(600);
  await panel(page).getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Change graph" }).click();
  await expect(panel(page).getByRole("slider", { name: "a" })).toHaveValue("2");
  await expect(panel(page).getByRole("slider", { name: "b" })).toHaveValue("1");
  expect(await things(page)).toBe(1);
  await ctx.close();
});

test("a ruler and a protractor lie on the board as one piece each", async ({ browser }, info) => {
  const { page, ctx } = await board(browser, "ruler");
  await openAdd(page, "Diagrams");
  await panel(page).getByRole("button", { name: "Ruler" }).click();
  await expect.poll(() => things(page)).toBe(1);
  if (info.project.name === "phone") await openAdd(page, "Diagrams");
  await panel(page).getByRole("button", { name: "Protractor" }).click();
  await expect.poll(() => things(page)).toBe(2);
  await ctx.close();
});

test("who watches sees which page the teacher is on, and goes there", async ({ browser }) => {
  const { page, ctx } = await board(browser, "pages");
  await openAdd(page, "Questions");
  await panel(page).getByLabel("How many").selectOption("12");
  await panel(page).getByRole("button", { name: "Add to whiteboard" }).click();
  await expect(page.getByText("Page 1 of 3")).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByLabel("Link sharing").selectOption("view");
  await page.getByRole("button", { name: "Close" }).click();

  const second = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const student = await second.newPage();
  await signIn(student, testEmail("pages-s"));
  await finishWelcome(student, "Sol Student", 3, 1998);
  await expect(student).toHaveURL(/\/home$/);
  await student.goto(page.url());
  await expect(student.getByText("Page 1 of 3")).toBeVisible({ timeout: 30_000 });
  await expect(student.getByRole("button", { name: /is on page/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByRole("button", { name: "Next page" }).click();
  await student.getByRole("button", { name: "Tola is on page 3" }).click();
  await expect(student.getByText("Page 3 of 3")).toBeVisible();
  await expect(student.getByRole("button", { name: /is on page/ })).toHaveCount(0);
  await second.close();
  await ctx.close();
});
