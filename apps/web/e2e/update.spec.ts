import { expect, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// D-060: what people have open when a new version goes online keeps working.
databaseUrl(); // loads .env.local
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 180_000 });
test.use({ actionTimeout: 15_000 });

type Marked = Window & { sameLoad?: boolean };
/** Leaves a mark in the page that is gone once the page has been loaded again. */
const mark = (page: Page) => page.evaluate(() => void ((window as Marked).sameLoad = true));
const sameLoad = (page: Page) => page.evaluate(() => (window as Marked).sameLoad === true);

test("an update while people are in a call, on a whiteboard and in the middle of a form", async ({
  browser,
  request,
}) => {
  test.skip(test.info().project.name === "phone", "it does not depend on the screen");
  await withOwnApp(
    request,
    3193,
    async ({ url, database, db, stop, start, nextVersion }) => {
      const ctx = await browser.newContext({
        baseURL: url,
        permissions: ["camera", "microphone"],
        extraHTTPHeaders: { "x-forwarded-for": randomIp() },
      });
      const call = await ctx.newPage();
      // The tip in a call comes after two minutes (D-026). Here after one second.
      await call.addInitScript(() => {
        const every = window.setInterval.bind(window);
        window.setInterval = ((run: () => void, ms?: number) =>
          every(run, ms === 120_000 ? 1000 : ms)) as typeof window.setInterval;
      });
      await signIn(call, testEmail("update"), database);
      await finishWelcome(call, "Uma Update", 4, 1980);
      await expect(call).toHaveURL(/\/home$/);
      const [form, board, stream] = [await ctx.newPage(), await ctx.newPage(), await ctx.newPage()];

      await call.getByRole("button", { name: "New meeting" }).click();
      await call.getByRole("button", { name: "Start meeting" }).click();
      const controls = call.getByRole("toolbar", { name: "Call controls" });
      await expect(controls).toBeVisible();
      const tip = call.getByRole("complementary", { name: /^Tip:/ });
      await expect(tip).toBeVisible({ timeout: 20_000 });

      await form.goto("/settings");
      await form.getByLabel("Name", { exact: true }).fill("Uma Updated");

      await board.goto("/boards");
      await board.getByRole("button", { name: "New whiteboard" }).click();
      const drawn = board.locator("[data-board-canvas]");
      const draw = async (x: number) => {
        await board.bringToFront();
        const box = (await board.locator("canvas.interactive").boundingBox())!;
        await board.getByTitle(/^Rectangle/).click();
        await board.mouse.move(box.x + x, box.y + 200);
        await board.mouse.down();
        await board.mouse.move(box.x + x + 100, box.y + 280, { steps: 5 });
        await board.mouse.up();
        await board.keyboard.press("Escape");
      };
      await draw(300);
      await expect(drawn).toHaveAttribute("data-elements", "1");

      await stream.goto("/classes/new");
      await stream.getByLabel("Class name").fill("Biology");
      await stream.getByRole("button", { name: "Create class" }).click();
      const post = stream.getByLabel("Share something with your class");
      await post.fill("Bring your lab coat");

      // This form keeps nothing by itself, on a page that refreshes when the class starts to meet.
      const classUrl = stream.url();
      const work = await ctx.newPage();
      await work.goto(`${classUrl}/assignments/new`);
      await work.getByLabel("Instructions (optional)").fill("Read chapter 4");

      for (const page of [call, form, board, stream, work]) await mark(page);
      await call.bringToFront();
      await call.getByRole("button", { name: "People" }).click();
      await call.getByText("Meeting controls").click();
      await stop();

      // What did not work is said, and the switch does not pretend.
      await call.getByRole("button", { name: "Lock meeting" }).click();
      await expect(call.getByText(/^Something went wrong/)).toBeVisible();
      await expect(call.getByRole("button", { name: "Lock meeting" })).toBeVisible();
      await draw(500);
      nextVersion();
      // The whiteboard server is back a little earlier than the app, which hands out the tickets.
      let refused = 0;
      await board.route("**/ticket", (route) => (refused++ < 3 ? route.abort() : route.continue()));
      await start();
      await expect.poll(() => refused, { timeout: 30_000 }).toBeGreaterThan(3);

      // The call: closing the tip used to load the page again.
      await tip.getByRole("button", { name: "OK" }).click();
      await expect(tip).toBeHidden();
      await expect
        .poll(async () => (await db.query("SELECT 1 FROM tip_dismissal")).rowCount)
        .toBe(1);
      await expect(controls).toBeVisible();

      // The form saves what was typed before the update.
      await form.getByRole("button", { name: "Save", exact: true }).first().click();
      await expect
        .poll(async () => (await db.query('SELECT name FROM "user"')).rows[0].name)
        .toBe("Uma Updated");

      // The whiteboard takes what was drawn before and after.
      await draw(700);
      await expect(drawn).toHaveAttribute("data-elements", "3");
      await expect(board.getByText("All changes saved")).toBeVisible({ timeout: 15_000 });
      const other = await ctx.newPage();
      await other.goto(board.url());
      await expect(other.locator("[data-board-canvas]")).toHaveAttribute("data-elements", "3");

      // Another page loads the new version, and the words not posted yet are still there.
      await stream.getByRole("link", { name: "Home", exact: true }).first().click();
      await expect(stream).toHaveURL(/\/home$/);
      await expect.poll(() => sameLoad(stream)).toBe(false);
      await stream.goBack();
      await expect(post).toHaveValue("Bring your lab coat");

      // The class starts to meet: the page with the form waits, and lets the words stay.
      const lesson = await ctx.newPage();
      await lesson.goto(classUrl);
      await lesson.getByRole("button", { name: "Start class meeting" }).click();
      await lesson.getByRole("button", { name: "Start meeting" }).click();
      await expect(lesson.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
      await work.bringToFront();
      const told = await work.waitForResponse(
        async (r) => r.url().endsWith("/api/me/pulse") && (await r.json()).live?.length > 0,
      );
      expect(told.ok()).toBe(true);
      await work.waitForTimeout(1500); // Long enough for the page to load again, if it did.
      expect(await sameLoad(work), "the form was not loaded again").toBe(true);
      await expect(work.getByLabel("Instructions (optional)")).toHaveValue("Read chapter 4");

      expect(await sameLoad(call), "the call was not loaded again").toBe(true);
      expect(await sameLoad(board), "the whiteboard was not loaded again").toBe(true);
    },
    { boards: true },
  );
});
