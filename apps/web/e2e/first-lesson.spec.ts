import { expect, test, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// What a teacher meets before the first lesson: ready-made whiteboards, diagrams, flowcharts from
// text and a practice call (D-095).
databaseUrl(); // loads .env.local, where the addresses of the other servers are for local runs
test.describe.configure({ timeout: 90_000 });

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  await signIn(page, testEmail(label));
  await finishWelcome(page, name, 3, 1958);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page };
}

const canvas = (page: Page) => page.locator("[data-board-canvas]");
const panel = (page: Page) => page.locator("[data-board-panel]");
const things = async (page: Page) => Number(await canvas(page).getAttribute("data-elements"));
async function openAdd(page: Page, what: string) {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await panel(page).getByRole("button", { name: what, exact: true }).click();
}

test.describe("whiteboards", () => {
  test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");

  test("a ready-made lesson opens from Home, once, and is an ordinary whiteboard", async ({
    browser,
  }) => {
    const { page, ctx } = await person(browser, "lesson", "Tola Teacher");
    await page.getByRole("link", { name: /Open a ready-made lesson/ }).click();
    await page
      .getByRole("region", { name: "Ready-made lessons" })
      .getByRole("button", { name: /Forces/ })
      .click();
    await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
    await expect.poll(() => things(page), { timeout: 30_000 }).toBeGreaterThan(20);
    const made = await things(page);
    await expect(page.getByText("Page 1 of")).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 20_000 });
    // Coming back to it adds nothing.
    await page.waitForTimeout(3000);
    await page.reload();
    await expect.poll(() => things(page), { timeout: 30_000 }).toBe(made);
    await page.goto("/boards");
    await expect(page.getByRole("link", { name: /Forces/ }).first()).toBeVisible();
    await ctx.close();
  });

  test("diagrams, a flowchart from text, clearing and undoing", async ({ browser }) => {
    const { page, ctx } = await person(browser, "diagram", "Tola Teacher");
    await page.goto("/boards");
    await page.getByRole("button", { name: "New whiteboard" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });

    await openAdd(page, "Diagrams");
    await panel(page).getByRole("button", { name: "Battery" }).click();
    await expect.poll(() => things(page)).toBe(6);
    // The panel stays, because a circuit has several parts.
    await panel(page).getByRole("button", { name: "Lamp" }).click();
    await expect.poll(() => things(page)).toBe(11);
    await page.keyboard.press("Escape");

    await openAdd(page, "Flowchart");
    await panel(page)
      .getByRole("textbox", { name: "Steps" })
      .fill("Read the question\nIs there a diagram?\nYes: Label it\nNo: Draw one\nSolve");
    await panel(page).getByRole("button", { name: "Add", exact: true }).click();
    await expect.poll(() => things(page)).toBeGreaterThan(18);
    const all = await things(page);
    await expect(page.getByRole("button", { name: "Change flowchart" })).toBeVisible();

    await page.getByTestId("main-menu-trigger").click();
    await page.getByText("Clear whiteboard").click();
    const ask = page.getByRole("dialog", { name: "Clear the whole whiteboard?" });
    await ask.getByRole("button", { name: "Cancel" }).click();
    expect(await things(page)).toBe(all);
    await page.getByTestId("main-menu-trigger").click();
    await page.getByText("Clear whiteboard").click();
    await ask.getByRole("button", { name: "Clear", exact: true }).click();
    await expect.poll(() => things(page)).toBe(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => things(page)).toBe(all);
    await ctx.close();
  });

  test("no other product is named on the board", async ({ browser }) => {
    const { page, ctx } = await person(browser, "names", "Tola Teacher");
    await page.goto("/boards");
    await page.getByRole("button", { name: "New whiteboard" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
    const others = /excalidraw|mermaid|excalifont|github/i;
    await page.getByTestId("main-menu-trigger").click();
    await expect(page.getByText("Clear whiteboard")).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(others);
    await page.getByText("Keyboard shortcuts").click();
    const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(help).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(others);
    await help.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    expect(await panel(page).innerText()).not.toMatch(others);
    await ctx.close();
  });
});

test("a practice call: let the student in, hear yourself, the board, a hand, done", async ({
  browser,
}) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a media server (LIVEKIT_URL)");
  test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");
  const { page, ctx } = await person(browser, "practice", "Tola Teacher");
  await page.getByRole("button", { name: /Try a practice call/ }).click();
  await expect(page).toHaveURL(/\/m\/[a-z-]+$/);
  const link = page.url();
  await page.getByRole("button", { name: "Start practice call" }).click();

  const bar = page.getByRole("region", { name: "Practice" });
  await expect(bar).toContainText("Let the student in");
  await page.getByRole("button", { name: "Admit", exact: true }).click();
  await expect(bar).toContainText("Check your sound");
  await expect(page.getByTestId("tile")).toHaveCount(2);

  // Nobody else gets in with the link, with or without an account.
  const guest = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const stranger = await guest.newPage();
  await stranger.goto(link);
  await expect(stranger.getByText("This meeting has ended.")).toBeVisible();
  const code = link.split("/").at(-1)!;
  const tried = await guest.request.post(`/api/meetings/${code}/practice`, {
    data: { do: "enter" },
    headers: { origin: new URL(link).origin },
  });
  expect(tried.status()).toBe(403);
  await guest.close();

  await bar.getByRole("button", { name: "Speak" }).click();
  await expect(bar).toContainText("Speak now");
  await expect(bar).toContainText("Did you hear yourself?", { timeout: 20_000 });
  await bar.getByRole("button", { name: "Yes" }).click();
  await expect(bar).toContainText("Mute and unmute");
  await page.getByRole("button", { name: "Mute", exact: true }).click();
  await page.getByRole("button", { name: "Unmute", exact: true }).click();
  await expect(bar).toContainText("Open the whiteboard");
  await page.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await expect(bar).toContainText("Answer a raised hand");
  await page.getByRole("button", { name: "Let them talk" }).click();
  await expect(bar).toContainText("You are ready");
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await page.getByText("Leave the meeting").click();
  await expect(page.getByRole("heading", { name: "Practice finished" })).toBeVisible();

  // It leaves nothing behind in the lists.
  await page.goto("/meetings");
  await expect(page.getByRole("heading", { name: "Meetings" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Practice call/ })).toHaveCount(0);
  await ctx.close();
});
