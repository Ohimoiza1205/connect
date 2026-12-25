import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  endForEveryone,
  finishWelcome,
  keptLesson,
  openPeople,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";
import { test } from "./test";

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

test("a lesson goes on through a reload, and is saved when its computer is gone", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "the lesson is given on a computer");
  test.skip(!process.env.JOBS_SECRET, "needs JOBS_SECRET");
  const [host, adult] = await Promise.all([
    person(browser, "Hana Host", 1980),
    person(browser, "Abe Adult", 1990),
  ]);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await inCall(host);
  await callMenu(host, "Lesson replay");
  await expect(label(host)).toContainText("Lesson replay on");

  // Told before joining, and again inside. Without an account there is no yes to give.
  const guest = await (
    await browser.newContext({ permissions: ["camera", "microphone"] })
  ).newPage();
  for (const [p, button] of [
    [guest, "Ask to join"],
    [adult, "Ask to join"],
  ] as const) {
    await p.goto(link);
    await expect(p.getByText("This lesson is being kept.")).toBeVisible();
    if (p === guest) await p.getByLabel("Your name").fill("Gus Guest");
    await p.getByRole("button", { name: button }).click();
    await expect(host.getByText(/ wants to join$/)).toBeVisible({ timeout: 30_000 });
    await host.getByRole("button", { name: "Admit", exact: true }).click();
    await inCall(p);
  }
  await expect(label(guest)).toContainText("Lesson replay on");
  await expect(guest.getByRole("button", { name: "Keep my voice" })).toHaveCount(0);

  const code = new URL(link).pathname.split("/").at(-1)!;
  const lesson = async () =>
    (
      await sql<{ id: string; state: string; meeting: string }>(
        `SELECT r.id, r.state, r."meetingId" AS meeting FROM lesson_replay r
         JOIN meeting m ON m.id = r."meetingId" WHERE m.code = $1`,
        [code],
      )
    ).at(-1)!;
  const { id, meeting } = await lesson();
  const pieces = (name: string) =>
    sql<{ run: number }>(
      `SELECT DISTINCT p.run FROM replay_part p JOIN replay_voice v ON v.id = p."voiceId"
       JOIN "user" u ON u.id = v."userId" WHERE v."replayId" = $1 AND u.name = $2`,
      [id, name],
    );

  // A yes, some sound, and the yes taken back while the lesson goes on: all of it is gone.
  await label(adult).getByRole("button", { name: "Keep my voice" }).click();
  await expect.poll(() => pieces("Abe Adult"), { timeout: 20_000 }).toHaveLength(1);
  // Also in a pause.
  await label(host).getByRole("button", { name: "Pause" }).click();
  await expect(label(adult)).toContainText("Lesson replay paused");
  await label(adult).getByRole("button", { name: "Remove my voice" }).click();
  await expect(adult.getByText("Your voice was removed.")).toBeVisible();
  await adult.waitForTimeout(6000);
  expect(await pieces("Abe Adult")).toHaveLength(0);
  await expect(label(adult).getByRole("button", { name: "Keep my voice" })).toHaveCount(0);
  await label(host).getByRole("button", { name: "Resume" }).click();
  await expect(label(adult)).toContainText("Lesson replay on");
  await expect.poll(() => pieces("Hana Host"), { timeout: 20_000 }).toHaveLength(2);

  // The browser asks before the page is closed. Whoever stays is still in the call.
  host.once("dialog", (d) => void d.dismiss());
  const asked = host.waitForEvent("dialog");
  await host.close({ runBeforeUnload: true });
  await asked;
  await host.waitForTimeout(1500);
  await inCall(host);
  await expect(label(host)).toContainText("Lesson replay on");

  // The page is loaded again in the middle: the same lesson goes on.
  await host.reload();
  await host.getByRole("button", { name: /^(Start meeting|Join now|Rejoin)$/ }).click();
  await inCall(host);
  await expect(label(host)).toContainText("Lesson replay on");
  await expect.poll(() => pieces("Hana Host"), { timeout: 20_000 }).toHaveLength(3);
  expect((await lesson()).id).toBe(id);

  // The computer is gone, without a word. The jobs end the lesson and put it together. Here it
  // began ten minutes ago and was last heard of so that 20 seconds of it count.
  await host.context().close();
  await sql(
    `UPDATE lesson_replay SET "startedAt" = "startedAt" - interval '10 minutes',
       "beatAt" = "startedAt" - interval '10 minutes 40 seconds', "pausedMs" = 0 WHERE id = $1`,
    [id],
  );
  const tick = await adult.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
  });
  expect(tick.ok()).toBe(true);
  await expect(label(adult)).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(async () => (await lesson())?.state, { timeout: 15_000 }).toBe("ready");

  await adult.goto(`/meetings/${meeting}`);
  await adult.getByRole("link", { name: /Hana Host's meeting, / }).click();
  await expect(adult).toHaveURL(new RegExp(`/lessons/${id}$`));
  await expect(adult.getByTestId("lesson-time")).toContainText("/ 0:20");
  expect((await guest.request.get(`/api/replays/${id}/board`)).status()).toBe(404);
});

test("a pause keeps nothing, and the replay goes straight on", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "the lesson is given on a computer");
  const host = await person(browser, "Pia Pause", 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const code = new URL(host.url()).pathname.split("/").at(-1)!;
  await host.getByRole("button", { name: "Start meeting" }).click();
  await inCall(host);
  await host.getByRole("button", { name: "Whiteboard", exact: true }).click();
  const surface = host.locator("[data-board-canvas] canvas.interactive").first();
  await expect(surface).toBeVisible({ timeout: 30_000 });
  await expect(host.getByText("All changes saved").first()).toBeAttached({ timeout: 30_000 });
  await callMenu(host, "Lesson replay");
  await expect(label(host)).toContainText("Lesson replay on");
  const began = Date.now();
  const write = async (text: string, y: number) => {
    const box = (await surface.boundingBox())!;
    await host.locator('[data-board-canvas] [data-testid="toolbar-text"]').click({ force: true });
    await host.mouse.click(box.x + 260, box.y + y);
    await host.keyboard.type(text);
    await host.keyboard.press("Escape");
  };
  await host.waitForTimeout(2000);
  await write("Before the pause", 200);
  await host.waitForTimeout(3000);

  // The answer to it is lost on the way: it is asked again, and nothing is kept meanwhile.
  await host.route(
    "**/replay",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await label(host).getByRole("button", { name: "Pause" }).click();
  await expect(label(host)).toContainText("Lesson replay paused");
  const paused = Date.now();
  await expect(label(host).getByRole("button", { name: "Mark this moment" })).toHaveCount(0);
  await write("A private word", 280);
  await host.waitForTimeout(8000);
  const resume = label(host).getByRole("button", { name: "Resume" });
  await resume.click();
  await expect(label(host)).toContainText("Lesson replay on");
  const away = Date.now() - paused;
  await host.waitForTimeout(2000);
  await write("After the pause", 360);
  await host.waitForTimeout(3000);
  await label(host).getByRole("button", { name: "Stop" }).click();
  const took = Date.now() - began;
  await expect(host.getByText("Lesson replay saved")).toBeVisible();

  const lesson = async () =>
    (
      await sql<{ id: string; state: string; durationMs: number }>(
        `SELECT r.id, r.state, r."durationMs" FROM lesson_replay r
         JOIN meeting m ON m.id = r."meetingId" WHERE m.code = $1`,
        [code],
      )
    )[0]!;
  await expect.poll(async () => (await lesson()).state, { timeout: 30_000 }).toBe("ready");
  const { id, durationMs } = await lesson();
  expect(Math.abs(durationMs - (took - away))).toBeLessThan(2500);

  // What was written is a list to go through. What was written in the pause is not in it.
  await host.goto(`/lessons/${id}`);
  await expect(host.getByRole("tab", { name: "Board" })).toBeVisible({ timeout: 30_000 });
  const lines = host.getByRole("tabpanel").getByRole("listitem");
  await expect(lines).toHaveCount(2);
  await expect(lines.nth(0)).toContainText("Before the pause");
  await expect(lines.nth(1)).toContainText("After the pause");
  await lines.nth(1).getByRole("button").click();
  const slider = host.getByRole("slider", { name: "Moment" });
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(durationMs / 2);

  // The sound is as long as the lesson without the pause.
  const sound = await host.locator("audio").evaluate((a) => (a as HTMLAudioElement).duration);
  expect(Math.abs(sound * 1000 - durationMs)).toBeLessThan(1500);
});

test("outside a class, only who was there while it was kept can open it", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "the lesson is given on a computer");
  const [tutor, early, late, out] = await Promise.all([
    person(browser, "Tom Tutor", 1980),
    person(browser, "Eli Early", 1990),
    person(browser, "Lea Late", 1991),
    person(browser, "Oda Out", 1992),
  ]);
  await tutor.getByRole("button", { name: "New meeting" }).click();
  await expect(tutor).toHaveURL(/\/m\/[a-z-]+$/);
  const link = tutor.url();
  const code = new URL(link).pathname.split("/").at(-1)!;
  await tutor.getByRole("button", { name: "Start meeting" }).click();
  await inCall(tutor);
  const comeIn = async (p: Page) => {
    await p.goto(link);
    await p.getByRole("button", { name: "Ask to join" }).click();
    await tutor
      .getByRole("button", { name: "Admit", exact: true })
      .first()
      .click({ timeout: 30_000 });
    await inCall(p);
  };
  // One link, one student after the other.
  await comeIn(early);
  await early.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(early.getByRole("toolbar", { name: "Call controls" })).toHaveCount(0);
  await early.goto("/home");
  await expect(tutor.getByText("Eli Early", { exact: true })).toHaveCount(0, { timeout: 30_000 });

  await callMenu(tutor, "Lesson replay");
  await expect(label(tutor)).toContainText("Lesson replay on");
  await comeIn(late);
  await comeIn(out);
  for (const p of [late, out]) {
    await p.getByRole("alertdialog").getByRole("button", { name: "Keep my voice" }).click();
    await expect(label(p)).toContainText("Your voice is kept");
  }
  // Two or three talk at the same time.
  await tutor.waitForTimeout(7000);
  await openPeople(tutor);
  await tutor.getByRole("button", { name: "More options for Oda Out" }).click();
  await tutor.getByRole("button", { name: /^Remove/ }).click();
  const sure = tutor.getByRole("button", { name: "Remove", exact: true });
  if (await sure.isVisible().catch(() => false)) await sure.click();
  await expect(out.getByRole("toolbar", { name: "Call controls" })).toHaveCount(0, {
    timeout: 20_000,
  });
  await tutor.waitForTimeout(2000);
  await label(tutor).getByRole("button", { name: "Stop" }).click();
  await expect(tutor.getByText("Lesson replay saved")).toBeVisible();

  const [{ id }] = (await sql<{ id: string }>(
    `SELECT r.id FROM lesson_replay r JOIN meeting m ON m.id = r."meetingId" WHERE m.code = $1`,
    [code],
  )) as [{ id: string }];
  const board = async (p: Page) => (await p.request.get(`/api/replays/${id}/board`)).status();
  await expect.poll(() => board(late), { timeout: 30_000 }).toBe(200);
  expect(await board(tutor)).toBe(200);
  expect(await board(early)).toBe(404);
  expect(await board(out)).toBe(404);
  const told = await sql<{ name: string }>(
    `SELECT u.name FROM notification n JOIN "user" u ON u.id = n."userId" WHERE n.href = $1`,
    [`/lessons/${id}`],
  );
  expect(told.map((t) => t.name)).toEqual(["Lea Late"]);

  // Everyone who spoke is heard at the same moment.
  const loud = await sql<{ loud: string }>(`SELECT loud FROM replay_voice WHERE "replayId" = $1`, [
    id,
  ]);
  expect(loud).toHaveLength(3);
  const together = [...loud[0]!.loud].filter((_, s) =>
    loud.every((l) => Number(l.loud[s] ?? 0) > 0),
  );
  expect(together.length).toBeGreaterThan(2);

  // Thrown out and without a way in, they can still take their voice back.
  await out.goto("/settings/privacy");
  await out.getByRole("button", { name: /^Remove my voice from / }).click();
  await out.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(out.getByRole("heading", { name: "Your voice in lessons" })).toHaveCount(0);
  expect(await sql(`SELECT 1 FROM replay_voice WHERE "replayId" = $1`, [id])).toHaveLength(2);
});

test("a lesson survives a break in the teacher's connection", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "the lesson is given on a computer");
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const host = await ctx.newPage();
  // As a train in a tunnel does: what is open breaks, and nothing new opens.
  await host.addInitScript(() => {
    const w = window as unknown as { cutNow: () => void };
    const open = new Set<{ close(): void }>();
    const Socket = window.WebSocket;
    window.WebSocket = class extends Socket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        open.add(this);
      }
    };
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor(config?: RTCConfiguration) {
        super(config);
        open.add(this);
      }
    };
    w.cutNow = () => {
      open.forEach((o) => o.close());
      open.clear();
    };
  });
  await signIn(host, testEmail("tunnel"));
  await finishWelcome(host, "Tia Tunnel", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const code = new URL(host.url()).pathname.split("/").at(-1)!;
  await host.getByRole("button", { name: "Start meeting" }).click();
  await inCall(host);
  await callMenu(host, "Lesson replay");
  await expect(label(host)).toContainText("Lesson replay on");
  await host.waitForTimeout(6000);

  await ctx.setOffline(true);
  await host.evaluate(() => (window as unknown as { cutNow: () => void }).cutNow());
  await expect(host.getByText(/Connection lost\. Reconnecting/)).toBeVisible({ timeout: 20_000 });
  await host.waitForTimeout(12_000);
  await ctx.setOffline(false);
  await expect(host.getByText(/Connection lost\. Reconnecting/)).toHaveCount(0, {
    timeout: 60_000,
  });
  await expect(label(host)).toContainText("Lesson replay on");
  await host.waitForTimeout(6000);
  await label(host).getByRole("button", { name: "Stop" }).click();
  await expect(host.getByText("Lesson replay saved")).toBeVisible();

  const lessons = () =>
    sql<{ state: string; durationMs: number; loud: string }>(
      `SELECT r.state, r."durationMs", v.loud FROM lesson_replay r
       JOIN meeting m ON m.id = r."meetingId" JOIN replay_voice v ON v."replayId" = r.id
       WHERE m.code = $1`,
      [code],
    );
  await expect.poll(async () => (await lessons())[0]?.state, { timeout: 30_000 }).toBe("ready");
  const all = await lessons();
  expect(all).toHaveLength(1);
  const { loud, durationMs } = all[0]!;
  expect(durationMs).toBeGreaterThan(22_000);
  // The fake microphone beeps every second. What was said without connection is there too.
  const silent = [...loud].map((l) => (l > "0" ? "" : "-")).join("");
  expect(loud.length).toBeGreaterThan(22);
  expect(silent.length).toBeLessThan(5);
  await ctx.close();
});

test("the player on a phone, upright and held sideways", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "this is about a phone");
  const page = await person(browser, "Pam Phone", 1980);
  await page.goto("/classes/new");
  await page.getByLabel("Class name").fill("Phones");
  await page.getByRole("button", { name: "Create class" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Phones" })).toBeVisible();
  const { id } = await keptLesson(new URL(page.url()).pathname.split("/").at(-1)!);
  await page.goto(`/lessons/${id}`);
  const board = page.locator("[data-lesson-canvas]");
  await expect(board).toHaveAttribute("data-elements", /\d/, { timeout: 30_000 });
  for (const size of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
    { width: 667, height: 375 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    const at = `${size.width} x ${size.height}`;
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      at,
    ).toBeLessThanOrEqual(0);
    // Room for the whiteboard, and for the list with its way out.
    const box = (await board.boundingBox())!;
    expect(box.height, at).toBeGreaterThan(130);
    await expect(page.getByRole("button", { name: "Close moments" }), at).toBeInViewport({
      ratio: 1,
    });
    await expect(page.getByRole("button", { name: "Play", exact: true }), at).toBeInViewport({
      ratio: 1,
    });
  }
});
