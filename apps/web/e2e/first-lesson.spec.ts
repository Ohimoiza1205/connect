import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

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

  test("a ready-made lesson opens from Whiteboards, once, and is an ordinary whiteboard", async ({
    browser,
  }) => {
    const { page, ctx } = await person(browser, "lesson", "Tola Teacher");
    await page.getByRole("link", { name: /Open a whiteboard/ }).click();
    await page.getByRole("heading", { name: "Ready-made lessons" }).click();
    await page.getByRole("button", { name: /Forces/ }).click();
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

  test("diagrams, a flowchart from text, clearing and undoing", async ({ browser }, info) => {
    const phone = info.project.name === "phone";
    const { page, ctx } = await person(browser, "diagram", "Tola Teacher");
    await page.goto("/boards");
    await page.getByRole("button", { name: "New whiteboard" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });

    await openAdd(page, "Flowchart");
    const steps = panel(page).getByRole("textbox", { name: "Steps" });
    await steps.fill("Read the question\nIs there a diagram?\nYes: Label it\nNo: Draw one\nSolve");
    await panel(page).getByRole("button", { name: "Add", exact: true }).click();
    await expect.poll(() => things(page)).toBeGreaterThan(8);
    const flow = await things(page);
    // Picked again, it can be changed as text.
    await page.locator("[data-board-canvas] .excalidraw-container").focus();
    await page.keyboard.press("Control+a");
    await page.getByRole("button", { name: "Change flowchart" }).click();
    await expect(steps).toHaveValue(/Is there a diagram/);
    await steps.press("End");
    await steps.fill((await steps.inputValue()) + "\nCheck the units");
    await panel(page).getByRole("button", { name: "Change", exact: true }).click();
    await expect.poll(() => things(page)).toBeGreaterThan(flow);
    const before = await things(page);

    await openAdd(page, "Diagrams");
    await panel(page).getByRole("button", { name: "Battery" }).click();
    await expect.poll(() => things(page)).toBe(before + 6);
    // On a computer the panel stays, because a circuit has several parts.
    if (phone) await openAdd(page, "Diagrams");
    await panel(page).getByRole("button", { name: "Lamp" }).click();
    await expect.poll(() => things(page)).toBe(before + 11);
    if (!phone) await panel(page).getByRole("button", { name: "Close" }).click();
    await expect(panel(page)).toHaveCount(0);
    const all = await things(page);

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

  test("the calculator writes a sum on the board with its answer", async ({ browser }) => {
    const { page, ctx } = await person(browser, "sums", "Tola Teacher");
    await page.goto("/boards");
    await page.getByRole("button", { name: "New whiteboard" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
    await openAdd(page, "Calculator");
    const sum = panel(page).getByLabel("Sum", { exact: true });
    const write = panel(page).getByRole("button", { name: "Add to whiteboard" });
    await sum.fill("2 +");
    await expect(write).toBeDisabled();
    await sum.fill("20 * sin(30°)");
    await expect(panel(page).getByLabel("Answer")).toHaveText("10");
    await sum.press("Enter");
    await expect.poll(() => things(page)).toBe(1);
    // It is a formula like any other, and the sum can be used again.
    await panel(page).getByRole("button", { name: "20 * sin(30°)" }).click();
    await expect(sum).toHaveValue("20 * sin(30°)");
    await panel(page).getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Change formula" }).click();
    await expect(panel(page).getByRole("textbox", { name: "Formula" })).toHaveValue(
      "20 * sin(30°) = 10",
    );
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
}, info) => {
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

  // It is no lesson, so there is nothing to keep of it.
  const kept = await page.request.post(`/api/meetings/${code}/replay`, {
    data: { action: "start" },
    headers: { origin: new URL(link).origin },
  });
  expect(kept.status()).toBe(403);

  await bar.getByRole("button", { name: "Speak" }).click();
  await expect(bar).toContainText("Speak now");
  await expect(bar).toContainText("Did you hear yourself?", { timeout: 20_000 });
  await bar.getByRole("button", { name: "Yes" }).click();
  await expect(bar).toContainText("Mute and unmute");
  await page.getByRole("button", { name: "Mute", exact: true }).click();
  await page.getByRole("button", { name: "Unmute", exact: true }).click();
  await expect(bar).toContainText("Open the whiteboard");
  // On a phone it is in the menu, and the line says so.
  if (info.project.name === "phone") {
    await expect(bar).toContainText("Press More");
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.locator("[data-menu]").getByText("Whiteboard", { exact: true }).click();
  } else await page.getByRole("button", { name: "Whiteboard", exact: true }).click();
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

test("a student without an account keeps the whiteboard after the call", async ({
  browser,
}, info) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a media server (LIVEKIT_URL)");
  test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");
  test.skip(info.project.name === "phone", "the same page on every screen");
  const { page, ctx } = await person(browser, "keeps", "Tola Teacher");
  await page.getByRole("button", { name: "New meeting" }).click();
  await expect(page).toHaveURL(/\/m\/[a-z-]+$/);
  await page.getByRole("button", { name: "Start meeting" }).click();
  const guest = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const student = await guest.newPage();
  await student.goto(page.url());
  await student.getByLabel(/name/i).fill("Sol Student");
  await student.getByRole("button", { name: "Ask to join" }).click();
  await page.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 20_000 });
  await page.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await openAdd(page, "Diagrams");
  await panel(page).getByRole("button", { name: "Ramp" }).click();
  await expect.poll(() => things(student), { timeout: 30_000 }).toBeGreaterThan(3);
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await page.getByText("End meeting for everyone").click();
  const kept = student.getByRole("region", { name: "Whiteboard from this call" });
  const file = student.waitForEvent("download");
  await kept.getByRole("button", { name: "Download as a PDF" }).click({ timeout: 20_000 });
  expect((await file).suggestedFilename()).toBe("Tola Teacher's meeting.pdf");
  await expect(kept).toContainText("Saved in your downloads.");
  await guest.close();
  await ctx.close();
});
