import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Live boards through the whiteboard sync server (apps/collab), started by playwright.config.ts.
databaseUrl(); // loads .env.local, where COLLAB_URL is set for local runs
test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail(label));
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page };
}

/**
 * Collects requests to other sites and Content Security Policy refusals. Excalidraw lists a CDN
 * copy of each font after ours; the browser drops those entries because our policy only allows
 * fonts from our own site, so they are refused before any connection is made (D-029).
 */
function watchPrivacy(page: Page) {
  const problems: string[] = [];
  const cdnFont = /esm\.sh\/@excalidraw\/excalidraw@[\d.]+\/dist\/prod\/fonts\//;
  page.on("console", (m) => {
    const t = m.text();
    if (/Content Security Policy|Refused to/.test(t) && !(cdnFont.test(t) && /font-src/.test(t))) {
      problems.push(t);
    }
  });
  page.on("requestfinished", (r) => {
    const u = new URL(r.url());
    if (
      !["localhost", "127.0.0.1"].includes(u.hostname) &&
      !["data:", "blob:"].includes(u.protocol)
    ) {
      problems.push(r.url());
    }
  });
  return problems;
}

const canvas = (page: Page) => page.locator("[data-board-canvas]");
const count = (page: Page) => canvas(page).getAttribute("data-elements");

async function drawRectangle(page: Page, x: number, y: number) {
  const box = (await page.locator("canvas.interactive").boundingBox())!;
  await page.getByTitle(/^Rectangle/).click();
  await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.down();
  await page.mouse.move(box.x + x + 120, box.y + y + 80, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.press("Escape");
}

// A one-page PDF with a line of text, for the import test.
const PDF = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 44>>stream
BT /F1 24 Tf 40 100 Td (Worksheet 1) Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`;

test("owner draws, shares a link, a second person draws live, and access can be taken away", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "drawing with a mouse is tested on desktop");
  test.setTimeout(120_000);
  const owner = await person(browser, "boardowner", "Olu Owner");
  const problems = watchPrivacy(owner.page);

  await owner.page.getByRole("link", { name: "Whiteboards", exact: true }).click();
  await expect(owner.page.getByRole("heading", { name: "Whiteboards", exact: true })).toBeVisible();
  await owner.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(owner.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await expect(owner.page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });

  await owner.page.getByLabel("Board name").fill("Fractions lesson");
  await owner.page.getByLabel("Board name").press("Enter");

  await drawRectangle(owner.page, 500, 250);
  await expect.poll(() => count(owner.page)).toBe("1");

  // Import a PDF: its page is added as an image people can write on.
  await owner.page.locator('input[type="file"]').setInputFiles({
    name: "worksheet.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(PDF),
  });
  await expect(owner.page.getByText("Added 1 page.")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => count(owner.page)).toBe("2");

  // Share with a link that lets people draw.
  await owner.page.getByRole("button", { name: "Share" }).click();
  await owner.page.getByLabel("Link sharing").selectOption("edit");
  const link = await owner.page.getByLabel("Board link").inputValue();
  expect(link).toContain("/boards/");

  const guest = await person(browser, "boardguest", "Gina Guest");
  await guest.page.goto(new URL(link).pathname);
  await expect(guest.page.getByRole("heading", { name: "Fractions lesson" })).toBeVisible();
  await expect(guest.page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => count(guest.page)).toBe("2");

  // The guest draws; the owner sees it within a moment (sync latency target: under 1 second).
  await drawRectangle(guest.page, 700, 380);
  const started = Date.now();
  await expect.poll(() => count(owner.page), { intervals: [50] }).toBe("3");
  const latency = Date.now() - started;
  info.annotations.push({ type: "sync latency", description: `${latency} ms` });
  expect(latency).toBeLessThan(1000);

  // Saved versions.
  await owner.page.getByRole("button", { name: "More", exact: true }).click();
  await owner.page.getByRole("button", { name: "Earlier versions" }).click();
  await owner.page.getByRole("button", { name: "Save a version now" }).click();
  await expect(owner.page.getByText("Version saved.")).toBeVisible();
  const version = owner.page.getByRole("button", { name: /Saved version$/ }).first();
  await expect(version).toBeVisible();

  // Draw once more, then restore the saved version: the new rectangle goes, for everyone.
  await drawRectangle(owner.page, 450, 450);
  await expect.poll(() => count(owner.page)).toBe("4");
  await expect.poll(() => count(guest.page)).toBe("4");
  // Looking at it changes nothing.
  await version.click();
  await expect(owner.page.getByRole("img", { name: /^What was on the whiteboard/ })).toBeVisible();
  await owner.page.keyboard.press("Escape");
  await expect(version).toBeFocused();
  expect(await count(owner.page)).toBe("4");
  // From one version straight to another one: the way back has the focus.
  await version.click();
  await owner.page
    .getByRole("button", { name: /^\w{3} .*Saved/ })
    .last()
    .focus();
  await owner.page.keyboard.press("Enter");
  await expect(owner.page.getByRole("button", { name: "Back to now" })).toBeFocused();
  await owner.page.keyboard.press("Escape");
  // When the board as it is now cannot be kept, nothing is replaced.
  await owner.page.route("**/versions?kind=before_restore", (r) => r.abort());
  await version.click();
  await owner.page.getByRole("button", { name: "Restore this version" }).click();
  await expect(owner.page.getByText("The version could not be restored.")).toBeVisible();
  expect(await count(owner.page)).toBe("4");
  await owner.page.unroute("**/versions?kind=before_restore");
  await owner.page.getByRole("button", { name: "Restore this version" }).click();
  await expect(owner.page.getByText("Version restored.")).toBeVisible();
  await expect.poll(() => count(owner.page)).toBe("3");
  await expect.poll(() => count(guest.page)).toBe("3");
  await owner.page.getByRole("button", { name: "Close" }).click();

  // The guest's board now lists it under "Shared with you".
  await guest.page.goto("/boards");
  await expect(guest.page.getByRole("heading", { name: "Shared with you" })).toBeVisible();
  await expect(guest.page.getByRole("link", { name: "Fractions lesson" })).toBeVisible();

  // The owner makes the guest a viewer: the guest's board reopens as view only.
  await guest.page.getByRole("link", { name: "Fractions lesson" }).click();
  await expect(guest.page.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
  await owner.page.getByRole("button", { name: "Share" }).click();
  await owner.page.getByLabel("Access for Gina Guest").selectOption("viewer");
  await expect(guest.page.getByText("View only")).toBeVisible({ timeout: 15_000 });
  // Who only watches and looked elsewhere has a way back to where something is drawn.
  await expect.poll(() => count(guest.page)).toBe(await count(owner.page));
  const there = guest.page.getByRole("button", { name: "See what is being drawn" });
  await guest.page.waitForTimeout(500);
  await expect(there).toHaveCount(0);
  for (let i = 0; i < 6; i++)
    await guest.page
      .locator("[data-board-canvas] canvas.interactive")
      .dispatchEvent("wheel", { deltaY: 3000 });
  await drawRectangle(owner.page, 520, 300);
  await there.click();
  await expect(there).toHaveCount(0);
  await expect(guest.page.getByRole("button", { name: "Scroll back to content" })).toHaveCount(0);

  // Turning the link off stops the guest.
  await owner.page.getByLabel("Link sharing").selectOption("none");
  await expect(owner.page.getByText("Off. The link opens nothing.")).toBeVisible();
  await guest.page.reload();
  await expect(guest.page.getByRole("heading", { name: "Board not found" })).toBeVisible();

  // Deleting asks first, and the safe answer has the focus.
  await owner.page.getByRole("button", { name: "Close", exact: true }).click();
  await owner.page.getByRole("button", { name: "More", exact: true }).click();
  await owner.page.getByRole("button", { name: "Delete whiteboard" }).click();
  await expect(owner.page.getByRole("button", { name: "Keep it" })).toBeFocused();
  await owner.page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(owner.page).toHaveURL(/\/boards$/);
  await expect(owner.page.getByRole("link", { name: "Fractions lesson" })).toHaveCount(0);

  // Everything came from our own site.
  expect(problems).toEqual([]);
  await owner.ctx.close();
  await guest.ctx.close();
});

test("a board you have no access to is not found", async ({ browser }) => {
  const someone = await person(browser, "boardnobody", "Nia Nobody");
  await someone.page.goto("/boards/00000000-0000-4000-8000-000000000000");
  await expect(someone.page.getByRole("heading", { name: "Board not found" })).toBeVisible();
  const res = await someone.page.request.post(
    "/api/boards/00000000-0000-4000-8000-000000000000/ticket",
    { headers: { Origin: new URL(someone.page.url()).origin } },
  );
  expect(res.status()).toBe(404);
  await someone.ctx.close();
});

test("boards list is accessible and opens on a phone", async ({ browser }) => {
  const p = await person(browser, "boardlist", "Lia List");
  await p.page.goto("/boards");
  await expect(p.page.getByRole("button", { name: "New whiteboard" })).toBeVisible();
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  const results = await new AxeBuilder({ page: p.page }).analyze();
  expect(results.violations).toEqual([]);
  await p.ctx.close();
});

test("the host opens the meeting whiteboard for everyone and can stop others drawing", async ({
  browser,
}, info) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  test.skip(info.project.name !== "desktop", "drawing with a mouse is tested on desktop");
  test.setTimeout(120_000);
  const hostCtx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("boardhost"));
  await finishWelcome(host, "Hana Host", 5, 1979);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const guestCtx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const guest = await guestCtx.newPage();
  await guest.goto(link);
  await guest.getByLabel("Your name").fill("Gabi Guest");
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 15_000 });
  await expect(guest.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 15_000,
  });

  // The host opens the whiteboard; it opens for the guest too.
  await host.getByRole("button", { name: "Whiteboard" }).click();
  await expect(host.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });
  await expect(guest.getByRole("region", { name: "Whiteboard" })).toBeVisible({ timeout: 10_000 });
  await expect(guest.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });

  // The guest draws and the host sees it.
  await drawRectangle(guest, 500, 250);
  await expect.poll(() => count(host)).toBe("1");

  // The host lets only themselves draw: the guest's board becomes view only.
  await host.getByLabel("Everyone can draw").uncheck();
  await expect(guest.getByText("View only")).toBeVisible({ timeout: 15_000 });

  // A hand goes up, and this one person gets the pen until the host takes it back (D-064).
  await guest.getByRole("button", { name: "Raise hand" }).click();
  await host.getByRole("button", { name: "Let them draw" }).click();
  await expect(guest.getByText("You can draw on the whiteboard now.")).toBeVisible();
  await expect(guest.getByText("All changes saved")).toBeVisible({ timeout: 15_000 });
  await expect(guest.getByTestId("toolbar-freedraw")).toBeChecked();
  await drawRectangle(guest, 500, 400);
  await expect.poll(() => count(host)).toBe("2");
  await host.getByRole("button", { name: /^Stop Gabi Guest/ }).click();
  await expect(guest.getByText("View only")).toBeVisible({ timeout: 15_000 });
  await expect(host.getByText(/can draw$/).filter({ hasText: "Gabi" })).toHaveCount(0);

  // After the call the board is in the host's Boards list.
  await host.goto("/boards");
  await expect(host.getByText(/from .*meeting/i)).toBeVisible();
  await hostCtx.close();
  await guestCtx.close();
});

test("signed out while drawing: the board says so, and sends the drawing after signing in again", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "it does not depend on the screen");
  const { ctx, page } = await person(browser, "sam", "Sam Signedout");
  const lines: { close: () => Promise<void> }[] = [];
  await page.routeWebSocket(/:1234/, (ws) => {
    ws.connectToServer();
    lines.push(ws);
  });
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await drawRectangle(page, 300, 150);
  await expect(page.getByText("All changes saved")).toBeVisible();

  const cookies = await ctx.cookies();
  await ctx.clearCookies();
  await lines.at(-1)!.close();
  await expect(page.getByText(/^Signed out\. Sign in again/)).toBeVisible({ timeout: 20_000 });
  await drawRectangle(page, 300, 300);
  await expect.poll(() => count(page)).toBe("2");

  await ctx.addCookies(cookies);
  await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 20_000 });
  const again = await ctx.newPage();
  await again.goto(page.url());
  await expect(canvas(again)).toHaveAttribute("data-elements", "2");
});
