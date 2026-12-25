import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  endForEveryone,
  finishWelcome,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";

// Lesson replay (D-096): the whiteboard and the voices of those who said yes, kept while a real
// call goes on, and gone through again afterwards by the people of that lesson and nobody else.
databaseUrl();
test.skip(
  !process.env.LIVEKIT_URL || !process.env.COLLAB_URL,
  "needs LiveKit and the whiteboard sync server",
);
test.describe.configure({ timeout: 150_000 });

async function person(browser: Browser, name: string, year: number) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  await signIn(page, testEmail(name.split(" ")[0]!.toLowerCase()));
  await finishWelcome(page, name, 4, year);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}
const inCall = (p: Page) =>
  expect(p.getByRole("toolbar", { name: "Call controls" })).toBeVisible({ timeout: 30_000 });
const label = (p: Page) => p.getByTestId("recording-indicator");
const post = (p: Page, path: string, data?: object) =>
  p.request.post(path, { data: data ?? {}, headers: { origin: new URL(p.url()).origin } });

async function joinClass(p: Page, code: string) {
  await p.getByLabel("Meeting or class code, or link").fill(code);
  await p.getByRole("button", { name: "Join", exact: true }).click();
  await p.getByRole("button", { name: "Join class" }).click();
  await expect(p).toHaveURL(/\/classes\/[0-9a-f-]{36}$/);
}
async function joinCall(p: Page, link: string) {
  await p.goto(link);
  await p.getByRole("button", { name: "Join now" }).click();
  await inCall(p);
}

test("a class goes through its lesson again: what was drawn, and what was said", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "the lesson is given on a computer");
  const [teacher, adult, minor, stranger] = await Promise.all([
    person(browser, "Tara Teacher", 1980),
    person(browser, "Ada Adult", 1990),
    person(browser, "Mia Minor", new Date().getUTCFullYear() - 14),
    person(browser, "Sid Stranger", 1985),
  ]);
  await teacher.goto("/classes/new");
  await teacher.getByLabel("Class name").fill("Geometry");
  await teacher.getByRole("button", { name: "Create class" }).click();
  await expect(teacher.getByRole("heading", { level: 1, name: "Geometry" })).toBeVisible();
  const classPath = new URL(teacher.url()).pathname;
  const code = (await teacher.getByTestId("class-code").textContent())!.trim();
  await Promise.all([joinClass(adult, code), joinClass(minor, code)]);
  // Nothing was kept yet, so there is no tab for it.
  await expect(teacher.getByRole("link", { name: "Lessons" })).toHaveCount(0);

  await teacher.getByRole("button", { name: "Start class meeting" }).click();
  await teacher.getByRole("button", { name: "Start meeting" }).click();
  await inCall(teacher);
  const link = teacher.url();
  await Promise.all([joinCall(adult, link), joinCall(minor, link)]);

  await callMenu(teacher, "Lesson replay");
  await expect(label(teacher)).toContainText("Lesson replay on");
  // Everyone is told, and nobody's voice is kept without a yes. Under 18 there is no such yes.
  for (const p of [adult, minor]) {
    const notice = p.getByRole("alertdialog", { name: "This lesson is being kept" });
    await expect(notice).toContainText("Tara Teacher keeps the whiteboard and their own voice");
    await expect(notice.getByRole("button", { name: "Leave meeting" })).toBeVisible();
  }
  await expect(minor.getByRole("button", { name: "Keep my voice" })).toHaveCount(0);
  const meeting = new URL(link).pathname.split("/").at(-1)!;
  expect(
    (await post(minor, `/api/meetings/${meeting}/replay`, { action: "voice", on: true })).ok(),
  ).toBe(false);
  await minor.getByRole("button", { name: "OK", exact: true }).click();
  await adult.getByRole("alertdialog").getByRole("button", { name: "Keep my voice" }).click();
  await expect(label(adult)).toContainText("Your voice is kept");

  // The teacher draws two things, with time between them.
  await teacher.getByRole("button", { name: "Whiteboard", exact: true }).click();
  const surface = teacher.locator("[data-board-canvas] canvas.interactive").first();
  await expect(surface).toBeVisible({ timeout: 30_000 });
  await expect(teacher.getByText("All changes saved").first()).toBeAttached({ timeout: 30_000 });
  const stroke = async (x: number, y: number) => {
    const box = (await surface.boundingBox())!;
    await teacher.mouse.move(box.x + x, box.y + y);
    await teacher.mouse.down();
    await teacher.mouse.move(box.x + x + 30, box.y + y + 60, { steps: 8 });
    await teacher.mouse.move(box.x + x + 90, box.y + y, { steps: 8 });
    await teacher.mouse.up();
  };
  await stroke(260, 220);
  await teacher.waitForTimeout(5000);
  await stroke(420, 260);
  await minor.getByRole("button", { name: "Mark this moment" }).click();
  await expect(minor.getByText("Marked. Only you see it in the replay.")).toBeVisible();
  await teacher.waitForTimeout(4000);

  await label(teacher).getByRole("button", { name: "Stop" }).click();
  await expect(teacher.getByText("Lesson replay saved")).toBeVisible();
  await expect(label(minor)).toHaveCount(0, { timeout: 15_000 });
  await endForEveryone(teacher);

  // It is ready without the jobs, because the teacher's browser said that it had sent everything.
  await expect
    .poll(
      async () =>
        (
          await sql(
            `SELECT state FROM lesson_replay WHERE title = 'Geometry' ORDER BY "startedAt" DESC LIMIT 1`,
          )
        )[0],
      { timeout: 30_000 },
    )
    .toMatchObject({ state: "ready" });

  await minor.goto(classPath);
  await minor.getByRole("link", { name: "Lessons" }).click();
  await minor.getByRole("link", { name: /^Geometry, / }).click();
  await expect(minor).toHaveURL(/\/lessons\/[0-9a-f-]{36}$/);
  const lesson = new URL(minor.url()).pathname;
  const id = lesson.split("/").at(-1)!;
  await expect(minor.getByRole("heading", { level: 1, name: "Geometry" })).toBeVisible();
  const board = minor.locator("[data-lesson-canvas]");
  const slider = minor.getByRole("slider", { name: "Moment" });
  await expect(board).toHaveAttribute("data-elements", "0", { timeout: 30_000 });

  // Back and forth by hand: the board is as it was at that moment.
  const length = Number(await slider.getAttribute("max"));
  expect(length).toBeGreaterThan(10_000);
  await slider.fill(String(length));
  await expect(board).toHaveAttribute("data-elements", "2");
  const [first] = await sql<{ data: string }>(
    `SELECT id AS data FROM replay_part WHERE "replayId" = $1 AND kind = 'board'`,
    [id],
  );
  expect(first).toBeTruthy();
  let seen = "";
  for (let t = length; t >= 0; t -= 1000) {
    await slider.fill(String(t));
    await minor.waitForTimeout(50);
    seen += await board.getAttribute("data-elements");
  }
  expect(seen).toMatch(/^2+1+0+$/);

  // The voices play, in step with the board.
  await minor.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(() =>
      minor
        .locator("audio")
        .evaluateAll((all) =>
          all.map(
            (a) => !(a as HTMLAudioElement).paused && (a as HTMLAudioElement).currentTime > 1,
          ),
        ),
    )
    .toEqual([true, true]);
  await minor.getByRole("button", { name: "Pause", exact: true }).click();
  const drift = await minor
    .locator("audio")
    .evaluateAll((all) => all.map((a) => (a as HTMLAudioElement).currentTime));
  expect(Math.abs(drift[0]! - drift[1]!)).toBeLessThan(0.3);

  // Pressing a drawing goes to when it was drawn.
  await slider.fill(String(length));
  await minor.waitForTimeout(300);
  const box = (await board.boundingBox())!;
  let went = false;
  for (let y = 40; y < box.height - 40 && !went; y += 14)
    for (let x = 40; x < box.width - 40 && !went; x += 60) {
      await minor.mouse.click(box.x + x, box.y + y);
      went = await minor.getByRole("button", { name: "Pause", exact: true }).isVisible();
    }
  expect(went).toBe(true);
  await expect
    .poll(async () => Number(await slider.inputValue()), { timeout: 2000 })
    .toBeLessThan(length - 2000);
  await minor.getByRole("button", { name: "Pause", exact: true }).click();

  // The mark from the lesson is there, takes a note, and stays.
  await expect(minor.getByRole("button", { name: /^Go to \d/ })).toHaveCount(1);
  await minor.getByRole("textbox", { name: /^Note at/ }).fill("Ask about this");
  await minor.keyboard.press("Enter");
  await expect
    .poll(async () => (await sql(`SELECT note FROM replay_mark WHERE "replayId" = $1`, [id]))[0])
    .toEqual({ note: "Ask about this" });
  expect((await new AxeBuilder({ page: minor }).analyze()).violations).toEqual([]);

  // A student cannot delete it, and someone from outside does not even learn that it exists.
  await expect(minor.getByRole("button", { name: "Lesson settings" })).toHaveCount(0);
  await stranger.goto(lesson);
  await expect(stranger.getByRole("heading", { level: 1 })).not.toHaveText("Geometry");
  expect((await stranger.request.get(`/api/replays/${id}/board`)).status()).toBe(404);
  const mark = { action: "add", atMs: 0, note: "" };
  expect((await post(stranger, `/api/replays/${id}/marks`, mark)).status()).toBe(404);
  // The browser that keeps a lesson says that it is there. From anyone else, that is worth nothing.
  expect(await (await post(stranger, `/api/replays/${id}/sound`)).json()).toEqual({ live: false });
  const voices = await sql<{ id: string; name: string }>(
    `SELECT v.id, u.name FROM replay_voice v JOIN "user" u ON u.id = v."userId" WHERE v."replayId" = $1`,
    [id],
  );
  expect(voices.map((v) => v.name).sort()).toEqual(["Ada Adult", "Tara Teacher"]);
  for (const v of voices)
    expect((await stranger.request.get(`/api/replays/${id}/voices/${v.id}`)).status()).toBe(404);

  // Whoever said yes can take it back, long afterwards.
  await adult.goto("/settings/privacy");
  await adult.getByRole("button", { name: "Remove my voice from Geometry" }).click();
  await adult.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(adult.getByRole("heading", { name: "Your voice in lessons" })).toHaveCount(0);
  const gone = voices.find((v) => v.name === "Ada Adult")!;
  expect((await minor.request.get(`/api/replays/${id}/voices/${gone.id}`)).status()).toBe(404);
  expect(await sql(`SELECT 1 FROM replay_part WHERE "voiceId" = $1`, [gone.id])).toEqual([]);

  // Not shared: the student has no way in any more. Then it is deleted for good.
  await teacher.goto(lesson);
  await teacher.getByRole("button", { name: "Lesson settings" }).click();
  await teacher.getByText("Shared with Geometry").click();
  await expect(teacher.getByRole("switch", { name: "Shared with Geometry" })).not.toBeChecked();
  await expect
    .poll(async () => (await minor.request.get(`/api/replays/${id}/board`)).status())
    .toBe(404);
  await teacher.getByRole("button", { name: "Delete lesson" }).click();
  await teacher.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(teacher).toHaveURL(new RegExp(`${classPath}/lessons$`));
  expect(await sql(`SELECT 1 FROM replay_part WHERE "replayId" = $1`, [id])).toEqual([]);
});
