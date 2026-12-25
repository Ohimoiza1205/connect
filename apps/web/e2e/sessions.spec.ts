import { expect, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import {
  callMenu,
  databaseUrl,
  finishWelcome,
  latestEmail,
  openPeople,
  randomIp,
  signIn,
  testEmail,
} from "./helpers";
import { test } from "./test";

// D-056: what the host decides in a call counts for that session of the meeting, all of it and no
// longer. Through a real local LiveKit server.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "the rules do not depend on the screen");
  test.setTimeout(150_000);
});

async function person(browser: Browser, name: string) {
  const context = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await context.newPage();
  return { context, page, name };
}

async function member(browser: Browser, name: string) {
  const p = await person(browser, name);
  const email = testEmail("session");
  await signIn(p.page, email);
  await finishWelcome(p.page, name, 4, 1980);
  await expect(p.page).toHaveURL(/\/home$/);
  return { ...p, email };
}

const inCall = (page: Page) =>
  expect(page.getByRole("toolbar", { name: "Call controls" })).toBeVisible({ timeout: 20_000 });

/** Everyone left, and a week went by. */
async function nextWeek(code: string, db: Client) {
  await db.query(
    `UPDATE meeting SET "seenLiveAt" = "seenLiveAt" - interval '7 days' WHERE code = $1`,
    [code],
  );
}

test("a lock, a new passcode and no guests keep new people out, and nobody who is in", async ({
  browser,
}) => {
  const host = await member(browser, "Hana Host");
  await host.page.getByRole("button", { name: "New meeting" }).click();
  await expect(host.page).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.page.url();
  await host.page.getByRole("button", { name: "Start meeting" }).click();
  await inCall(host.page);
  const guest = await person(browser, "Gus Guest");
  await guest.page.goto(link);
  await guest.page.getByLabel("Your name").fill("Gus Guest");
  await guest.page.getByRole("button", { name: "Ask to join" }).click();
  await host.page.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await inCall(guest.page);

  // The host locks, and changes every other rule for coming in, then sends people to rooms.
  const code = new URL(link).pathname.split("/")[2]!;
  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  await db.query(
    `UPDATE meeting SET locked = true, "allowGuests" = false, "passcodeHash" = 'scrypt$a$b' WHERE code = $1`,
    [code],
  );
  await callMenu(host.page, "Breakout rooms");
  await host.page.getByLabel("Number of rooms").fill("1");
  await host.page.getByRole("button", { name: "Open rooms" }).click();
  await expect(guest.page.getByText(/Room 1/).first()).toBeVisible({ timeout: 20_000 });
  await inCall(guest.page);

  // Someone new stays out. A guest who reloads a locked meeting comes back in.
  const late = await person(browser, "Lou Late");
  await late.page.goto(link);
  await expect(late.page.getByText(/The host has locked this meeting/)).toBeVisible();
  await db.query(`UPDATE meeting SET "allowGuests" = true, "passcodeHash" = NULL WHERE code = $1`, [
    code,
  ]);
  await guest.page.reload();
  await guest.page.getByLabel("Your name").fill("Gus Guest");
  await guest.page.getByRole("button", { name: /Join now|Ask to join/ }).click();
  await inCall(guest.page);
  await db.end();
  for (const p of [host, guest, late]) await p.context.close();
});

test("each session starts fresh, and someone removed asks first", async ({ browser }) => {
  const host = await member(browser, "Hana Host");
  const [ina, remy] = [await member(browser, "Ina Invited"), await member(browser, "Remy Removed")];
  const page = host.page;
  await page.goto("/meetings/new");
  await page.getByLabel("Title").fill("Weekly review");
  await page.getByLabel("Invite people").fill(`${ina.email}, ${remy.email}`);
  await page.getByRole("button", { name: "Schedule meeting" }).click();
  const mail = await latestEmail(ina.email, /^Invitation: Weekly review/);
  const link = /https?:\/\/\S+\/m\/([a-z-]+)/.exec(mail.text)!;
  const code = link[1]!;
  const enter = async (who: Page) =>
    (
      await who.request.post(`/api/meetings/${code}/enter`, {
        headers: { origin: new URL(page.url()).origin },
        data: {},
      })
    ).json();

  await page.goto(`/m/${code}`);
  await page.getByRole("button", { name: "Start meeting" }).click();
  await inCall(page);
  await remy.page.goto(`/m/${code}`);
  await remy.page.getByRole("button", { name: "Join now" }).click();
  await inCall(remy.page);
  await openPeople(page);
  await page
    .getByRole("button", { name: "More options for Remy Removed" })
    .click({ timeout: 20_000 });
  await page.getByRole("button", { name: "Remove from meeting" }).click();
  await expect(remy.page.getByText("The host removed you from this meeting")).toBeVisible({
    timeout: 15_000,
  });
  expect(await enter(remy.page)).toMatchObject({ kind: "refused", reason: "removed" });

  const db = new Client({ connectionString: databaseUrl() });
  await db.connect();
  await db.query(`UPDATE meeting SET locked = true WHERE code = $1`, [code]);
  // While someone is there it is one session, however long it takes.
  await nextWeek(code, db);
  expect(await enter(remy.page)).toMatchObject({ kind: "refused", reason: "locked" });
  expect(await enter(ina.page)).toMatchObject({ kind: "refused", reason: "locked" });

  // Everyone leaves without ending it.
  await page.goto("/home");
  await expect
    .poll(
      async () => {
        await nextWeek(code, db);
        return (await enter(ina.page)).kind;
      },
      { timeout: 40_000 },
    )
    .toBe("admitted");
  expect(await enter(remy.page)).toMatchObject({ kind: "waiting" });
  // Nor do they see its page or notes, although they are invited and were there.
  const { rows } = await db.query(`SELECT id FROM meeting WHERE code = $1`, [code]);
  const looks = async (who: Page) => (await who.request.get(`/meetings/${rows[0].id}`)).status();
  expect(await looks(ina.page)).toBe(200);
  expect(await looks(remy.page)).toBe(404);
  expect((await remy.page.request.get(`/api/meetings/${code}/notes`)).status()).toBe(404);
  // The date they were there is not the date someone opened the link again.
  await db.query(
    `UPDATE meeting_attendee SET "updatedAt" = "updatedAt" - interval '7 days' WHERE "meetingId" = $1 AND state = 'admitted'`,
    [rows[0].id],
  );
  // Knocking once, and coming back another week, is not a way around the host.
  await nextWeek(code, db);
  expect(await enter(remy.page)).toMatchObject({ kind: "waiting" });
  expect(await looks(remy.page)).toBe(404);
  const seen = await db.query(
    `SELECT a."updatedAt" < now() - interval '6 days' AS old FROM meeting_attendee a JOIN "user" u ON u.id = a."userId"
     WHERE a."meetingId" = $1 AND u.name = 'Ina Invited'`,
    [rows[0].id],
  );
  expect(seen.rows).toEqual([{ old: true }]);

  await page.goto(`/m/${code}`);
  await page.getByRole("button", { name: "Start meeting" }).click();
  await inCall(page);
  await remy.page.goto(`/m/${code}`);
  await remy.page.getByRole("button", { name: "Ask to join" }).click();
  await page.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await inCall(remy.page);
  await page.goto("/home");
  await remy.page.goto("/home");
  await nextWeek(code, db);
  // Let in once, trusted again.
  await expect
    .poll(async () => (await enter(remy.page)).kind, { timeout: 40_000 })
    .toBe("admitted");
  await db.end();
  for (const p of [host, ina, remy]) await p.context.close();
});
