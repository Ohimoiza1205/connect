import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// What a whiteboard can do besides drawing: "Add" and "Together" (D-087).
databaseUrl(); // loads .env.local, where COLLAB_URL is set for local runs
test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");
test.describe.configure({ timeout: 60_000 });

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  await signIn(page, testEmail(label));
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page };
}

async function newBoard(page: Page) {
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
  return page.url();
}

async function shareAs(page: Page, mode: "edit" | "view") {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByLabel("Link sharing").selectOption(mode);
  await page.getByRole("button", { name: "Close" }).click();
}

const things = (page: Page) => page.locator("[data-board-canvas]");
const panel = (page: Page) => page.locator("[data-board-panel]");
async function openAdd(page: Page, what?: string) {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  if (what) await panel(page).getByRole("button", { name: what, exact: true }).click();
}
const together = (page: Page) =>
  page.getByRole("button", { name: "Together", exact: true }).click();

async function writeNote(page: Page, color: string, text: string) {
  await openAdd(page);
  await panel(page)
    .getByRole("button", { name: `${color} note` })
    .click();
  await page.locator("textarea.excalidraw-wysiwyg").fill(text);
  await page.keyboard.press("Escape");
}

test("formulas, graphs, templates and the rest go on the board, and undo takes back one step", async ({
  browser,
}) => {
  const { page, ctx } = await person(browser, "tools", "Tola Teacher");
  await newBoard(page);

  await openAdd(page, "Formula");
  await panel(page).getByRole("textbox", { name: "Formula" }).fill("1/2 + sqrt(9)");
  await expect(panel(page).getByAltText("Formula: 1/2 + sqrt(9)")).toBeVisible();
  await panel(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(things(page)).toHaveAttribute("data-elements", "1");
  // It opens again with what was typed.
  await page.getByRole("button", { name: "Change formula" }).click();
  await expect(panel(page).getByRole("textbox", { name: "Formula" })).toHaveValue("1/2 + sqrt(9)");
  await panel(page).getByRole("textbox", { name: "Formula" }).fill("x^2");
  await panel(page).getByRole("button", { name: "Change", exact: true }).click();
  await expect(things(page)).toHaveAttribute("data-elements", "1");

  await openAdd(page, "Graph");
  await panel(page).getByRole("textbox", { name: "Curve 1" }).fill("2x +");
  await expect(panel(page).getByText("This cannot be drawn yet.")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  await panel(page).getByRole("textbox", { name: "Curve 1" }).fill("2x + 1");
  await panel(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(things(page)).toHaveAttribute("data-elements", "2");

  // A cover hides an answer. "Show" takes it away, and undo brings back the cover alone.
  await openAdd(page, "Hide answer");
  await expect(things(page)).toHaveAttribute("data-elements", "3");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(things(page)).toHaveAttribute("data-elements", "2");
  await page.keyboard.press("Control+z");
  await expect(things(page)).toHaveAttribute("data-elements", "3");

  await openAdd(page, "Mind map");
  await panel(page).locator("textarea").fill("Energy\n  Sun\n  Wind");
  await panel(page).getByRole("button", { name: "Draw it" }).click();
  await expect.poll(async () => Number(await things(page).getAttribute("data-elements"))).toBe(11);

  await openAdd(page, "Templates");
  await panel(page).getByRole("button", { name: "Lesson plan" }).click();
  await expect
    .poll(async () => Number(await things(page).getAttribute("data-elements")))
    .toBeGreaterThan(15);

  await openAdd(page, "Paper");
  await panel(page).getByLabel("Squared").check();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);

  // All of it is there after a reload, the paper too.
  await expect(page.getByText("All changes saved")).toBeVisible();
  const before = await things(page).getAttribute("data-elements");
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(things(page)).toHaveAttribute("data-elements", before!, { timeout: 30_000 });
  await openAdd(page, "Paper");
  await expect(panel(page).getByLabel("Squared")).toBeChecked();
  await ctx.close();
});

test("a board becomes a PDF with a page for each slide, and a video", async ({ browser }) => {
  const { page, ctx } = await person(browser, "slides", "Tola Teacher");
  await newBoard(page);
  await openAdd(page, "Slide");
  await openAdd(page, "Slide");
  await expect(page.getByText("Page 2 of 2")).toBeVisible();

  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    (async () => {
      await page.getByRole("button", { name: "More", exact: true }).click();
      await page.getByRole("button", { name: "Download as a PDF" }).click();
    })(),
  ]);
  expect(pdf.suggestedFilename()).toBe("Untitled board.pdf");
  const file = readFileSync(await pdf.path(), "latin1");
  expect(file.startsWith("%PDF-")).toBe(true);
  expect(file).toContain("/Count 2");

  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Record a video" }).click();
  await expect(page.getByText("Recording the board and your voice")).toBeVisible();
  await expect(page.getByText("0:02", { exact: true })).toBeVisible();
  const [video] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Stop and save" }).click(),
  ]);
  expect(video.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
  expect(readFileSync(await video.path()).length).toBeGreaterThan(5000);
  await expect(page.getByText("The video is in your downloads.")).toBeVisible();
  await ctx.close();
});

test("timer, vote, ideas and slides are shared, also with people who only watch", async ({
  browser,
}) => {
  const owner = await person(browser, "lead", "Tola Teacher");
  const url = await newBoard(owner.page);
  await writeNote(owner.page, "Yellow", "Apples");
  await writeNote(owner.page, "Blue", "Pears");
  await shareAs(owner.page, "view");
  const guest = await person(browser, "watch", "Gina Guest");
  await guest.page.goto(url);
  await expect(guest.page.getByText("View only")).toBeVisible({ timeout: 30_000 });
  // Who only watches changes nothing.
  await expect(guest.page.getByRole("button", { name: "Add", exact: true })).toHaveCount(0);
  await expect(guest.page.getByRole("button", { name: "Together", exact: true })).toHaveCount(0);

  await together(owner.page);
  await panel(owner.page).getByRole("button", { name: "5 minutes" }).click();
  await expect(guest.page.getByRole("timer")).toHaveText(/^[45]:\d\d$/);
  await expect(guest.page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await owner.page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(guest.page.getByRole("timer")).toHaveCount(0);

  await together(owner.page);
  await owner.page
    .getByRole("group", { name: "Vote on the notes" })
    .getByRole("button", { name: "Start" })
    .click();
  await expect(guest.page.getByText("You have 3 votes")).toBeVisible();
  const vote = guest.page.getByRole("button", { name: /^Vote for Apples/ });
  await vote.click();
  await vote.click();
  await vote.click();
  // Nobody has more votes than the others.
  await expect(guest.page.getByText("You have voted")).toBeVisible();
  await vote.click({ force: true });
  await expect(vote).toHaveText("3");
  await expect(owner.page.getByText("1 of 2 voted")).toBeVisible();
  // Votes are secret until the result is shown.
  await expect(owner.page.getByText("votes for Apples")).toHaveCount(0);
  await owner.page.getByRole("button", { name: "Show result" }).click();
  await expect(guest.page.getByText("votes for Apples")).toHaveCount(1);
  await owner.page.getByRole("button", { name: "Close", exact: true }).click();

  await together(owner.page);
  await owner.page.getByLabel(/Answers stay hidden/).fill("What did you learn?");
  await owner.page.getByLabel("Show names").uncheck();
  await panel(owner.page).getByRole("button", { name: "Start" }).last().click();
  await expect(guest.page.getByRole("heading", { name: "What did you learn?" })).toBeVisible();
  await guest.page.getByLabel("Your idea", { exact: true }).fill("Fractions");
  await guest.page.keyboard.press("Enter");
  await expect(owner.page.getByText("1 idea so far")).toBeVisible();
  const before = Number(await things(owner.page).getAttribute("data-elements"));
  await owner.page.getByRole("button", { name: "Show all" }).click();
  // The question, a note, and the words on it.
  await expect(things(guest.page)).toHaveAttribute("data-elements", String(before + 3));

  await together(owner.page);
  await panel(owner.page).getByRole("button", { name: "Present", exact: true }).click();
  await expect(owner.page.getByRole("toolbar", { name: "Presenting" })).toBeVisible();
  await expect(guest.page.getByText("Following")).toBeVisible();
  await owner.page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(owner.page.getByRole("toolbar", { name: "Presenting" })).toHaveCount(0);
  await expect(guest.page.getByText("Following")).toHaveCount(0);
  await owner.ctx.close();
  await guest.ctx.close();
});

test("every panel can be used without a mouse and read by a screen reader", async ({ browser }) => {
  const { page, ctx } = await person(browser, "panels", "Tola Teacher");
  const url = await newBoard(page);
  const problems: string[] = [];
  for (const theme of ["light", "dark"]) {
    await ctx.addCookies([{ name: "connect.theme", value: theme, url }]);
    await page.goto(url);
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
    for (const name of [
      "Add",
      "Together",
      "Templates",
      "Formula",
      "Graph",
      "Mind map",
      "Table",
      "Stamps",
      "Paper",
      "Lessons",
      "Diagrams",
      "Calculator",
      "Questions",
      "Flowchart",
    ]) {
      const title =
        { Questions: "Practice questions", Flowchart: "Flowchart from text" }[name] ?? name;
      if (name === "Together") await together(page);
      else await openAdd(page, name === "Add" ? undefined : name);
      await expect(panel(page).getByRole("heading", { name: title, exact: true })).toBeVisible();
      // The keyboard is in the panel, and Escape gives it back to the button.
      await expect(panel(page).locator(":focus")).toHaveCount(1);
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .include("[data-board-panel]")
        .analyze();
      for (const v of axe.violations)
        problems.push(
          `${name} (${theme}): ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
        );
      await page.keyboard.press("Escape");
      await expect(panel(page)).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: name === "Together" ? name : "Add", exact: true }),
      ).toBeFocused();
    }
  }
  expect(problems).toEqual([]);
  await ctx.close();
});

test("on a phone held sideways, or with large letters, no button covers another", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "phone", "phones only");
  const { page, ctx } = await person(browser, "sideways", "Sana Small");
  await newBoard(page);
  const hand = page.locator(".mobile-misc-tools-container label");
  const menu = page.locator(".App-toolbar-content .dropdown-menu-button").first();
  for (const [width, height, large] of [
    [844, 390, false],
    [360, 720, true],
    [390, 844, false],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      (on) => document.documentElement.classList.toggle("letters-larger", on),
      large,
    );
    for (const it of [hand, menu]) {
      await expect(it).toBeVisible();
      await expect
        .poll(() =>
          it.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const on = (x: number) => el.contains(document.elementFromPoint(x, r.y + r.height / 2));
            return on(r.x + 4) && on(r.right - 4);
          }),
        )
        .toBe(true);
    }
  }
  await ctx.close();
});
