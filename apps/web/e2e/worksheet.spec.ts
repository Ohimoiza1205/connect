import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page, type WebSocketRoute } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { databaseUrl, finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// Worksheets people write on (D-071): one stroke at a time, pages that stay put, a copy for each
// student, and a worked example that is written again step by step.
databaseUrl();
test.skip(!process.env.COLLAB_URL, "needs the whiteboard sync server (COLLAB_URL)");

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail(name.split(" ")[0]!.toLowerCase()));
  await finishWelcome(page, name, 4, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

const surface = (p: Page) => p.locator("[data-board-canvas] canvas.interactive").first();
const count = (p: Page) => p.locator("[data-board-canvas]").first().getAttribute("data-elements");
const saved = (p: Page) =>
  expect(p.getByText("All changes saved")).toBeVisible({ timeout: 30_000 });

async function newBoard(p: Page) {
  await p.goto("/boards");
  await p.getByRole("button", { name: "New whiteboard" }).click();
  await expect(p).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await saved(p);
  return new URL(p.url()).pathname.split("/").at(-1)!;
}

/** A line with the pen, which an empty board opens with. */
async function stroke(p: Page, x: number, y: number) {
  const box = (await surface(p).boundingBox())!;
  await p.mouse.move(box.x + x, box.y + y);
  await p.mouse.down();
  await p.mouse.move(box.x + x + 20, box.y + y + 30, { steps: 4 });
  await p.mouse.move(box.x + x + 40, box.y + y, { steps: 4 });
  await p.mouse.up();
}

/** A picture of one colour, as big as a page. */
const page = (p: Page) =>
  p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 400;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#dde6f7";
    ctx.fillRect(0, 0, 600, 400);
    return c.toDataURL("image/png").split(",")[1]!;
  });

test("a worksheet with several pages opens on the first one, and is read page by page", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const p = await person(browser, "Pia Pages");
  await newBoard(p);
  const sheet = await browser.newPage();
  await sheet.setContent(
    [1, 2, 3].map((n) => `<h1 style="break-after:${n < 3 ? "page" : "auto"}">${n}</h1>`).join(""),
  );
  await p
    .locator('input[type="file"][accept*="pdf"]')
    .first()
    .setInputFiles({
      name: "worksheet.pdf",
      mimeType: "application/pdf",
      buffer: await sheet.pdf({ format: "A4" }),
    });
  const pages = p.getByRole("navigation", { name: "Pages" });
  await expect(pages).toContainText("Page 1 of 3", { timeout: 20_000 });
  await saved(p);
  await p.reload();
  await expect(pages).toContainText("Page 1 of 3", { timeout: 20_000 });
  const next = pages.getByRole("button", { name: "Next page" });
  await next.click();
  await expect(pages).toContainText("Page 2 of 3");
  await next.click();
  await expect(pages).toContainText("Page 3 of 3");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await expect(next).toBeFocused();
  await pages.getByRole("button", { name: "Page before" }).click();
  await expect(pages).toContainText("Page 2 of 3");
  // Far away from everything, the way back is not covered by the pages.
  for (let i = 0; i < 12; i++) await surface(p).dispatchEvent("wheel", { deltaX: 3000 });
  await p.getByRole("button", { name: "Scroll back to content" }).click();
  await expect(pages).toBeVisible();
});

test("one step back is one stroke, a text is not lost, and pages stay put", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "drawing with a mouse and a keyboard");
  test.setTimeout(90_000);
  const p = await person(browser, "Tara Teacher");
  await newBoard(p);
  // Three strokes, one right after the other.
  for (const x of [300, 380, 460]) await stroke(p, x, 200);
  await expect.poll(() => count(p)).toBe("3");
  await p.keyboard.press("Control+z");
  await expect.poll(() => count(p)).toBe("2");
  await p.keyboard.press("Control+Shift+z");
  await expect.poll(() => count(p)).toBe("3");

  // Taking back a word while writing leaves the text there.
  await p.keyboard.press("t");
  const box = (await surface(p).boundingBox())!;
  await p.mouse.click(box.x + 320, box.y + 330);
  await p.keyboard.type("Solve for x");
  await p.keyboard.press("Control+z");
  await expect(p.locator("textarea.excalidraw-wysiwyg")).toBeVisible();
  await p.keyboard.type("Solve");
  await p.keyboard.press("Escape");
  await expect.poll(() => count(p)).toBe("4");

  // A page that was brought in is not taken away with the rest.
  await p.locator('input[type="file"]').setInputFiles({
    name: "page.png",
    mimeType: "image/png",
    buffer: Buffer.from(await page(p), "base64"),
  });
  await expect(p.getByText("Added 1 page.")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => count(p)).toBe("5");
  await p.keyboard.press("v");
  await p.mouse.click(box.x + 640, box.y + 560);
  await p.keyboard.press("Control+a");
  await p.keyboard.press("Delete");
  await expect.poll(() => count(p)).toBe("1");
  // Until somebody means it.
  await p.locator('[data-testid="main-menu-trigger"]').click();
  await p.getByText("Move or remove pages").click();
  await p.mouse.click(box.x + 640, box.y + 560);
  await p.keyboard.press("Control+a");
  await p.keyboard.press("Delete");
  await expect.poll(() => count(p)).toBe("0");
});

test("what was drawn arrives, also when the board is left before it was sent", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "drawing with a mouse");
  test.setTimeout(60_000);
  const p = await person(browser, "Olu Owner");
  let hold = false;
  const waiting: (() => void)[] = [];
  await p.routeWebSocket(/:1234|collab/, (ws: WebSocketRoute) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => {
      if (hold) waiting.push(() => server.send(m));
      else server.send(m);
    });
  });
  const id = await newBoard(p);
  hold = true;
  await stroke(p, 300, 200);
  await expect.poll(() => count(p)).toBe("1");
  await p.getByRole("link", { name: "Whiteboards" }).click();
  await expect(p.getByRole("heading", { level: 1, name: "Whiteboards" })).toBeVisible();
  hold = false;
  for (const send of waiting.splice(0)) send();
  await expect
    .poll(
      async () => (await sql(`SELECT "sizeBytes" FROM board WHERE id = $1`, [id]))[0]?.sizeBytes,
      {
        timeout: 20_000,
      },
    )
    .toBeGreaterThan(100);

  // Offline, a link does nothing but say so.
  await p.goto(`/boards/${id}`);
  await expect.poll(() => count(p), { timeout: 20_000 }).toBe("1");
  await p.context().setOffline(true);
  await p.getByRole("link", { name: "Whiteboards" }).click();
  await expect(p.getByText("You are offline. This page cannot open.")).toBeVisible();
  await expect(p).toHaveURL(new RegExp(id));
  await p.context().setOffline(false);
  await expect(p.getByText("You are offline. This page cannot open.")).toHaveCount(0);
});

test("a student follows the example step by step and writes on a copy of their own", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "drawing with a mouse");
  test.setTimeout(100_000);
  const [t, s] = await Promise.all([
    person(browser, "Tara Teacher"),
    person(browser, "Leo Learner"),
  ]);
  await t.goto("/classes/new");
  await t.getByLabel("Class name").fill("Algebra");
  await t.getByRole("button", { name: "Create class" }).click();
  await expect(t.getByRole("heading", { level: 1, name: "Algebra" })).toBeVisible();
  const classId = t.url().split("/").at(-1)!;
  const code = (await t.getByTestId("class-code").textContent())!.trim();
  await s.goto(`/classes/join/${code}`);
  await s.getByRole("button", { name: "Join class" }).click();
  await expect(s.getByRole("heading", { level: 1, name: "Algebra" })).toBeVisible();

  const boardId = await newBoard(t);
  await stroke(t, 300, 200);
  await stroke(t, 350, 200);
  await stroke(t, 300, 330);
  await expect.poll(() => count(t)).toBe("3");
  await saved(t);
  await expect
    .poll(
      async () =>
        (await sql(`SELECT "sizeBytes" FROM board WHERE id = $1`, [boardId]))[0]?.sizeBytes,
      {
        timeout: 20_000,
      },
    )
    .toBeGreaterThan(100);
  const assignment = randomUUID();
  await sql(
    `INSERT INTO assignment (id, "classId", "authorId", title, "publishedAt", "updatedAt")
     SELECT $1, $2, "ownerId", 'Lines', now(), now() FROM classroom WHERE id = $2`,
    [assignment, classId],
  );
  await sql(
    `INSERT INTO assignment_attachment (id, "assignmentId", kind, title, "boardId")
     VALUES ($1, $2, 'board', 'Lines sheet', $3)`,
    [randomUUID(), assignment, boardId],
  );

  // The example, one line for each press.
  await s.goto(`/boards/${boardId}`);
  await s.getByRole("button", { name: "Step by step" }).click({ timeout: 30_000 });
  const steps = s.getByRole("region", { name: "Step by step" });
  await expect(steps.getByText("Step 1 of 2")).toBeVisible();
  await expect(steps.getByRole("button", { name: "Next step" })).toBeFocused();
  await s.keyboard.press("Enter");
  await expect(steps.getByText("Step 2 of 2")).toBeVisible();
  const axe = await new AxeBuilder({ page: s })
    .exclude(".excalidraw")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await steps.getByRole("button", { name: "Done" }).click();
  await expect(steps).toHaveCount(0);
  await expect(s.getByRole("button", { name: "Step by step" })).toBeFocused();
  await s.keyboard.press("Enter");
  await expect(steps).toBeVisible();
  await s.keyboard.press("Escape");
  await expect(steps).toHaveCount(0);
  await expect.poll(() => count(s)).toBe("3");

  // A copy to write on: theirs alone, and the same one the next time.
  const place = `/classes/${classId}/assignments/${assignment}`;
  await s.goto(place);
  await s.getByRole("button", { name: /^Write on your copy/ }).click();
  await expect(s).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const copy = new URL(s.url()).pathname;
  expect(copy).not.toContain(boardId);
  await saved(s);
  await expect.poll(() => count(s)).toBe("3");
  // The pen is in their hand.
  await stroke(s, 500, 400);
  await expect.poll(() => count(s)).toBe("4");
  await saved(s);
  await s.getByRole("link", { name: "Done" }).click();
  await expect(s).toHaveURL(new RegExp(assignment));
  await s.getByRole("button", { name: /^Open your copy/ }).click();
  await expect(s).toHaveURL(new RegExp(`${copy}$`));
  await s.getByRole("link", { name: "Done" }).click();
  await expect(s).toHaveURL(new RegExp(assignment));
  // Taken off the work by mistake: what they wrote comes back.
  await s
    .getByRole("list", { name: "Your work" })
    .getByRole("button", { name: /^Remove/ })
    .click();
  await s.getByRole("button", { name: /^Write on your copy/ }).click();
  await expect(s).toHaveURL(new RegExp(`${copy}$`));
  await expect.poll(() => count(s), { timeout: 20_000 }).toBe("4");

  // The teacher's stays as it was, and theirs is not seen before it is turned in.
  await t.reload();
  await saved(t);
  await expect.poll(() => count(t)).toBe("3");
  expect((await t.goto(copy))!.status()).toBe(404);
  expect((await s.request.get(`/api/boards/${boardId}/state`)).status()).toBe(404);
  expect((await t.request.get(`/api/boards/${boardId}/state`)).status()).toBe(200);
});
