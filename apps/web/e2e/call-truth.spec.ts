import { expect, type Browser } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  finishWelcome,
  latestEmail,
  openPeople,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";
import { test } from "./test";

// D-055: what the call says is true, hands are dealt with in order, and the whiteboard and the
// chat survive leaving, coming back and breakout rooms.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 110_000 });
test.use({ actionTimeout: 15_000 });
const controls = { name: "Call controls" };

const open = async (browser: Browser) =>
  (
    await browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    })
  ).newPage();

test("hands, the board, the chat and the camera in a call with breakout rooms", async ({
  browser,
}) => {
  test.skip(test.info().project.name === "phone", "two browsers in a call are enough on desktop");
  const [host, mia] = await Promise.all([open(browser), open(browser)]);
  await signIn(host, testEmail("truthhost"));
  await finishWelcome(host, "Hana Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", controls)).toBeVisible();
  await mia.goto(link);
  await mia.getByLabel("Your name").fill("Mia Moss");
  await mia.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(mia.getByRole("toolbar", controls)).toBeVisible();
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Your own camera is your own doing.
  await mia.getByRole("button", { name: "Stop video" }).click();
  await expect(mia.getByRole("button", { name: "Start video" })).toBeVisible();
  await mia.waitForTimeout(500);
  await expect(mia.getByText("The host turned off your video.")).toHaveCount(0);

  // A raised hand stays in front of the host until it is dealt with.
  await mia.getByRole("button", { name: "Raise hand" }).click();
  await expect(mia.getByText("Your hand is up. You are next.")).toBeVisible();
  const hands = host.getByRole("region", { name: "Raised hands" });
  await expect(hands).toContainText("Mia Moss (Guest) has a hand up");
  await hands.getByRole("button", { name: "Let them talk" }).click();
  await expect(hands).toHaveCount(0);
  await expect(mia.getByText("The host is letting you talk.")).toBeVisible();
  await expect(mia.getByRole("button", { name: "Raise hand" })).toBeVisible();

  // The keyboard goes into the chat and back out.
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await expect(mia.getByLabel("Message everyone")).toBeFocused();
  await mia.keyboard.type("Homework is on page 12");
  await mia.keyboard.press("Enter");
  await expect(mia.getByRole("log").getByText("Homework is on page 12")).toBeVisible();
  await mia.keyboard.press("Escape");
  await expect(mia.getByRole("button", { name: /^Chat/ })).toBeFocused();

  // The whiteboard is still open for a host who leaves and comes back.
  await host.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await expect(mia.locator("[data-board-canvas]")).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Leave", exact: true }).click();
  await host.getByRole("button", { name: /Leave the meeting/ }).click();
  await host.getByRole("button", { name: "Rejoin" }).click();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.locator("[data-board-canvas]")).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Whiteboard", exact: true }).click();
  await expect(mia.locator("[data-board-canvas]")).toHaveCount(0);

  // A hand in a breakout room reaches the host in the main room.
  await callMenu(host, "Breakout rooms");
  await host.getByRole("button", { name: "Open rooms" }).click();
  await expect(mia.getByText("You are in Room 1.").first()).toBeVisible({ timeout: 20_000 });
  await host.getByRole("button", { name: "Close panel" }).click();
  await expect(host.getByText("Everyone is in breakout rooms")).toBeVisible();
  await mia.getByRole("button", { name: "Raise hand" }).click();
  await expect(mia.getByText("Your hand is up. The host has been told.")).toBeVisible();
  await expect(hands).toContainText("Mia Moss (Guest) in Room 1 has a hand up");
  await hands.getByRole("button", { name: "Go to Room 1" }).click();
  await expect(host.getByText("Mia Moss (Guest)", { exact: true })).toBeVisible({
    timeout: 20_000,
  });

  // The hand is still up after the host moved.
  await expect(hands).toContainText("Mia Moss (Guest) has a hand up");
  await hands.getByRole("button", { name: "Lower hand" }).click();
  await expect(mia.getByRole("button", { name: "Raise hand" })).toBeVisible();
  await expect(hands).toHaveCount(0);

  // What was written before the rooms opened is still there.
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await expect(mia.getByRole("log").getByText("Homework is on page 12")).toBeVisible();

  // She can go back to everyone by herself, without leaving the meeting.
  await mia.getByRole("button", { name: "Close panel" }).click();
  await mia.getByRole("button", { name: "Leave", exact: true }).click();
  await mia.getByRole("button", { name: "Back to the main room" }).click();
  await expect(mia.getByRole("button", { name: "Whiteboard" }).first()).toBeAttached({
    timeout: 20_000,
  });
  await expect(host.getByText("Mia Moss (Guest)", { exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });

  // What she writes is read by a host who has the chat closed.
  await callMenu(host, "Breakout rooms");
  await host.getByRole("button", { name: "Close all rooms" }).click();
  await expect(host.getByText("Mia Moss (Guest)", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });
  // The media server passes words on only once the line for them is open, just after the picture.
  await mia.waitForTimeout(1500);
  await mia.getByRole("button", { name: /^Chat/ }).click();
  await mia.getByLabel("Message everyone").fill("Why is it minus two?");
  await mia.keyboard.press("Enter");
  await host.getByRole("button", { name: /Why is it minus two\?/ }).click();
  await expect(host.getByRole("log")).toContainText("Why is it minus two?");
});

test("the host sees who is still missing, and tells them once", async ({ browser }) => {
  const [host, ines] = await Promise.all([open(browser), open(browser)]);
  const [inesMail, lateMail] = [testEmail("came"), testEmail("late")];
  await Promise.all([
    signIn(host, testEmail("misshost")).then(() => finishWelcome(host, "Holly Hart", 4, 1980)),
    signIn(ines, inesMail).then(() => finishWelcome(ines, "Ines Moreau", 4, 1980)),
  ]);
  await expect(host).toHaveURL(/\/home$/);
  await expect(ines).toHaveURL(/\/home$/);
  await host.goto("/meetings/new");
  await host.getByLabel("Title").fill("Budget hour");
  await host.getByLabel("Invite people").fill(`${inesMail}, ${lateMail}`);
  // Only once it is time can anyone be missing.
  const soon = new Date(Date.now() + 5 * 60_000).toISOString();
  await host.getByLabel("Date").fill(soon.slice(0, 10));
  await host.getByLabel("Start time").fill(soon.slice(11, 16));
  await host.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(host.getByText("Saved", { exact: true })).toBeVisible();
  await host.getByRole("link", { name: "Start meeting" }).click();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", controls)).toBeVisible();
  const url = host.url();
  await openPeople(host);
  const missing = host.getByRole("region", { name: "Not here yet" });
  await expect(missing.getByRole("listitem")).toHaveCount(2);

  await ines.goto(url);
  await ines.getByRole("button", { name: "Join now" }).click();
  await expect(ines.getByRole("toolbar", controls)).toBeVisible();
  await expect(missing.getByRole("listitem")).toHaveText([lateMail]);
  // Who else was asked is for the host alone.
  await openPeople(ines);
  await expect(ines.getByRole("button", { name: "Copy the link for someone else" })).toBeVisible();
  await expect(ines.getByRole("region", { name: "Not here yet" })).toHaveCount(0);
  const code = url.split("/m/")[1]!;
  expect((await ines.request.get(`/api/meetings/${code}/missing`)).status()).toBe(403);

  const since = Date.now() - 1000;
  await missing.getByRole("button", { name: "Tell them you are here" }).click();
  await expect(missing.getByRole("button", { name: "They were told" })).toBeDisabled();
  expect(
    (await latestEmail(lateMail, /^Holly Hart is waiting: Budget hour/, since)).text,
  ).toContain(`/m/${code}`);
  const again = await host.evaluate(
    async (c) => (await fetch(`/api/meetings/${c}/missing`, { method: "POST" })).status,
    code,
  );
  expect(again).toBe(429);

  // Someone the host asked and who came is someone they can find by name afterwards.
  const found = await host.evaluate(async () => {
    const res = await fetch("/api/me/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: "Moreau" }),
    });
    return ((await res.json()) as { hits: { kind: string; title: string }[] }).hits;
  });
  expect(found).toMatchObject([{ kind: "person", title: "Ines Moreau" }]);

  // Someone the host sends away is not called back by the same button.
  await sql(
    `UPDATE meeting_attendee SET state = 'removed' WHERE "userId" = (SELECT id FROM "user" WHERE email = $1)`,
    [inesMail],
  );
  await ines.goto("about:blank");
  await expect
    .poll(async () => {
      const res = await host.request.get(`/api/meetings/${code}/missing`);
      return ((await res.json()) as { missing: { name: string }[] }).missing.map((m) => m.name);
    })
    .toEqual([lateMail]);

  // One person cannot use up everybody's email for the day: it has an end, for changes too.
  await sql(`DELETE FROM rate_bucket WHERE key LIKE 'remind-missing%'`);
  await sql(
    `INSERT INTO rate_bucket (key, count, "expiresAt")
     SELECT 'meeting-mail:' || "hostId", 600, now() + interval '1 hour' FROM meeting WHERE code = $1
     ON CONFLICT (key) DO UPDATE SET count = 600`,
    [code],
  );
  const full = await host.evaluate(
    async (c) => (await fetch(`/api/meetings/${c}/missing`, { method: "POST" })).status,
    code,
  );
  expect(full).toBe(429);
  const [m] = await sql<{ id: string }>(`SELECT id FROM meeting WHERE code = $1`, [code]);
  await host.goto(`/meetings/${m!.id}/edit`);
  await host.getByLabel("Title").fill("Budget hour, again");
  await host.getByRole("button", { name: /^Save/ }).click();
  // The change is made all the same, and the host is told who did not hear of it.
  await expect(host.getByRole("heading", { name: "Budget hour, again" })).toBeVisible();
  await expect(host.getByText(/people? got no email/)).toBeVisible();
  for (const p of [host, ines]) await p.context().close();
});

test("words being typed on the whiteboard are kept when it closes", async ({ browser }) => {
  const host = await open(browser);
  const broken: string[] = [];
  host.on("pageerror", (e) => broken.push(e.stack ?? e.message));
  await signIn(host, testEmail("typing"));
  await finishWelcome(host, "Tess Typing", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", controls)).toBeVisible();
  const toBoard = async () => {
    const direct = host.getByRole("button", { name: "Whiteboard", exact: true });
    if (await direct.isVisible()) await direct.click();
    else await callMenu(host, /^Whiteboard/);
  };
  const board = host.locator("[data-board-canvas]");
  await toBoard();
  await expect(board).toHaveAttribute("data-elements", "0", { timeout: 40_000 });
  const box = (await board.boundingBox())!;
  await board.getByTestId("toolbar-text").check({ force: true });
  await host.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await host.locator("textarea.excalidraw-wysiwyg").pressSequentially("Half a sent");
  // Closed for them, by the host or a dropped permission: nobody clicked beside the words first.
  await host
    .getByRole("button", { name: /^Close( whiteboard)?$/ })
    .first()
    .evaluate((b: HTMLElement) => b.click());
  await expect(board).toHaveCount(0);
  await toBoard();
  await expect(board).toHaveAttribute("data-elements", "1", { timeout: 40_000 });
  expect(broken).toEqual([]);
  await host.context().close();
});
