import { readFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page } from "@playwright/test";
import { finishWelcome, latestEmail, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const OUTBOX = path.join(__dirname, "..", ".outbox", "emails.jsonl");

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
});

/** A signed-in person in their own browser context, landed on Home. */
async function person(browser: Browser, label: string, name: string) {
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await context.newPage();
  const email = testEmail(label);
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email, context };
}

async function schedule(page: Page, opts: { title: string; invitees?: string; passcode?: string }) {
  await page.goto("/meetings/new");
  await page.getByLabel("Title").fill(opts.title);
  if (opts.invitees) await page.getByLabel("Invite people").fill(opts.invitees);
  if (opts.passcode) {
    await page.getByText("Security", { exact: true }).click();
    await page.getByRole("radio", { name: "Require a passcode" }).check();
    await page.getByLabel("New passcode").fill(opts.passcode);
  }
  await page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const code = (await page.locator("text=/^Code: /").textContent())?.match(
    /[a-z]{3}-[a-z]{4}-[a-z]{3}/,
  )?.[0];
  expect(code).toBeTruthy();
  return { code: code!, url: page.url() };
}

test("New meeting starts an instant meeting in one click and shows on Home", async ({
  browser,
}) => {
  const host = await person(browser, "instant", "Ola Host");
  await host.page.getByRole("button", { name: "New meeting" }).click();
  await expect(host.page).toHaveURL(/\/m\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
  await expect(host.page.getByRole("button", { name: "Start meeting" })).toBeEnabled();
  await host.page.goto("/home");
  await expect(
    host.page.getByRole("link", { name: "Ola Host's meeting", exact: true }).first(),
  ).toBeVisible();
  await host.context.close();
});

test("scheduling sends calendar invites and the lobby rules apply (D-025)", async ({ browser }) => {
  test.setTimeout(90_000);
  const invitee = await person(browser, "invitee", "Ivy Invited");
  const host = await person(browser, "host", "Hal Host");
  const started = Date.now() - 1000;
  const { code, url } = await schedule(host.page, {
    title: "Planning review",
    invitees: `${invitee.email}, Not-A-User@Example.com`,
  });

  // Invitation emails carry a calendar invite.
  const mail = await latestEmail(invitee.email, /^Invitation: Planning review/, started);
  expect(mail.text).toContain(`/m/${code}`);
  const raw = await readFile(OUTBOX, "utf8");
  const sent = raw
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { to: string; icalEvent?: { method: string; content: string } })
    .filter((m) => m.to === "not-a-user@example.com");
  expect(sent.at(-1)?.icalEvent?.method).toBe("REQUEST");
  expect(sent.at(-1)?.icalEvent?.content).toContain("SUMMARY:Planning review");

  // The host can download the .ics file.
  const ics = await host.page.request.get(`${url.split("?")[0]}/calendar`);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain("BEGIN:VEVENT");

  // The invitee sees it on Home and goes straight in.
  await invitee.page.goto("/home");
  await expect(
    invitee.page.getByRole("link", { name: "Planning review", exact: true }).first(),
  ).toBeVisible();
  await invitee.page.goto(`/m/${code}`);
  await expect(invitee.page.getByRole("button", { name: "Join now" })).toBeVisible();

  // Someone signed in but not invited waits in the lobby, and cannot open the details page.
  const other = await person(browser, "other", "Otto Other");
  await other.page.goto(`/m/${code}`);
  await expect(other.page.getByRole("button", { name: "Ask to join" })).toBeVisible();
  const details = await other.page.goto(url.split("?")[0]!);
  expect(details?.status()).toBe(404);

  // A guest with no account also waits in the lobby.
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto(`/m/${code}`);
  await expect(guestPage.getByLabel("Your name")).toBeVisible();
  await expect(guestPage.getByRole("button", { name: "Ask to join" })).toBeVisible();
  await expect(guestPage.getByRole("heading", { name: "Planning review" })).toBeVisible();
  await expect(guestPage.getByText(invitee.email)).toHaveCount(0);
  // What a chat app shows for the link says nothing about this meeting.
  const preview = await guestPage
    .locator('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"]')
    .evaluateAll((all) => all.map((m) => m.getAttribute("content")).join("\n"));
  expect(preview).toContain("You are invited to a call");
  expect(preview).toContain("/media/previews/invitation.png");
  expect(preview).not.toContain("Planning review");

  // Cancelling tells invitees and closes the link.
  const before = Date.now() - 1000;
  await host.page.getByRole("button", { name: "Cancel this meeting", exact: true }).click();
  await host.page.getByRole("button", { name: "Cancel meeting", exact: true }).click();
  await expect(host.page.getByText("Cancelled", { exact: true })).toBeVisible();
  await latestEmail(invitee.email, /^Cancelled: Planning review/, before);
  await invitee.page.goto("/notifications");
  await expect(invitee.page.getByText("Planning review was cancelled").first()).toBeVisible();
  await guestPage.goto(`/m/${code}`);
  await expect(guestPage.getByText(/The host cancelled this meeting/)).toBeVisible();

  for (const c of [invitee.context, host.context, other.context, guest]) await c.close();
});

test("one week of a weekly meeting moves or is left out, and only the right people hear of it", async ({
  browser,
}) => {
  const [host, invitee] = await Promise.all([
    person(browser, "weekly-h", "Wanda Weekly"),
    person(browser, "weekly-i", "Ines Weekly"),
  ]);
  const p = host.page;
  const gone = testEmail("weekly-gone");
  const saved = p.getByRole("note").filter({ hasText: "Saved" });
  const first = new Date(Date.now() + 2 * 86_400_000);
  const day = (n: number) => new Date(first.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  const label = (iso: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(new Date(`${iso}T12:00:00Z`));

  await p.goto("/meetings/new");
  await p.getByLabel("Title").fill("Team hour");
  await p.getByLabel("Date").fill(day(0));
  await p.getByLabel("Start time").fill("10:00");
  await p.getByLabel("Repeat").selectOption("weekly");
  await p.getByLabel("Invite people").fill(`${invitee.email}, ${gone}`);
  await p.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(saved).toContainText("2 people got an invitation.");
  const url = p.url().split("?")[0]!;

  // A setting only the host sees is no reason to write to anyone.
  await p.getByRole("link", { name: "Edit", exact: true }).click();
  await p.getByText("Security", { exact: true }).click();
  await p.getByRole("checkbox", { name: /Only you can share/ }).check();
  await p.getByRole("button", { name: "Save changes" }).click();
  await expect(saved).toContainText("nobody got an email");

  // Someone taken off the list is told that, not that the meeting is off.
  let since = Date.now() - 1000;
  await p.getByRole("link", { name: "Edit", exact: true }).click();
  await p.getByRole("button", { name: `Remove ${gone}` }).click();
  await p.getByRole("button", { name: "Save changes" }).click();
  await expect(saved).toContainText("1 person was told not to come.");
  const off = await latestEmail(gone, /^No longer invited: Team hour/, since);
  expect(off.text).toContain("You do not need to come");

  // Next week is on another day, this once.
  since = Date.now() - 1000;
  await p.getByRole("link", { name: "Edit", exact: true }).click();
  await p.getByRole("link", { name: "Just one date" }).click();
  await p.getByLabel("Which date").selectOption(day(7));
  await p.getByLabel("Move it to").fill(day(8));
  await p.getByLabel("Start time").fill("15:00");
  await p.getByRole("button", { name: "Move this date" }).click();
  await expect(saved).toContainText("1 person got an email about the change.");
  await expect(
    p.getByText(new RegExp(`${label(day(7))} is moved to ${label(day(8))}`)),
  ).toBeVisible();
  const moved = await latestEmail(invitee.email, /^New time: Team hour/, since);
  expect(moved.text).toContain("this once");
  expect(moved.text).toContain(`It was ${label(day(7))}`);

  // This week does not take place. The meeting goes on with the date that was moved.
  since = Date.now() - 1000;
  await p.getByRole("button", { name: "Cancel this meeting", exact: true }).click();
  await p.getByRole("button", { name: `Only ${label(day(0))}` }).click();
  await expect(p.getByText(`Not on ${label(day(0))}`)).toBeVisible();
  await expect(p.getByRole("link", { name: "Start meeting" })).toBeVisible();
  const cancelled = await latestEmail(invitee.email, /^Cancelled: Team hour/, since);
  expect(cancelled.text).toContain("for one date");

  // The invited person reads the same in the app and in the calendar file.
  await invitee.page.goto("/notifications");
  await expect(invitee.page.getByText("Team hour is cancelled for one date")).toBeVisible();
  const ics = await (await invitee.page.request.get(`${url}/calendar`)).text();
  expect(ics).toContain("EXDATE");
  expect(ics).toContain("RECURRENCE-ID");

  // And it can be put back.
  await p.getByRole("button", { name: `Put ${label(day(0))} back as usual` }).click();
  await expect(p.getByText(`Not on ${label(day(0))}`)).toHaveCount(0);
  await latestEmail(invitee.email, /^On again: Team hour/, since);

  // A new time for every week starts from the next date.
  since = Date.now() - 1000;
  await p.getByRole("link", { name: "Edit", exact: true }).click();
  await p.getByLabel("Start time").fill("11:00");
  await p.getByRole("button", { name: "Save changes" }).click();
  await expect(saved).toContainText("1 person got an email about the change.");
  await expect(p.getByText(/is moved to/)).toHaveCount(0);
  const all = await latestEmail(invitee.email, /^New time: Team hour/, since);
  expect(all.text).toContain("11:00");
  expect(all.text).toContain("every week");

  // Planning something at the same time says so, and the meeting being changed is not in its own way.
  await p.goto("/meetings/new");
  await p.getByLabel("Date").fill(day(0));
  await p.getByLabel("Start time").fill("11:15");
  await expect(p.getByText(/You already have Team hour then/)).toBeVisible();
  await p.getByLabel("Start time").fill("19:00");
  await expect(p.getByText(/You already have/)).toHaveCount(0);
  await p.goto(`${url}/edit`);
  await p.getByLabel("Start time").fill("11:20");
  await p.waitForResponse((r) => r.url().includes("/api/me/busy"));
  await expect(p.getByText(/You already have/)).toHaveCount(0);

  // Only the host changes dates.
  await invitee.page.goto(`${url}/edit?only=1`);
  await expect(invitee.page.getByRole("heading", { name: "Edit meeting" })).toHaveCount(0);
  for (const c of [host.context, invitee.context]) await c.close();
});

test("a guest in another country sees the start on their own clock", async ({ browser }) => {
  const host = await person(browser, "far-host", "Ola Host");
  const { code } = await schedule(host.page, { title: "Far away" });
  await sql(
    `UPDATE meeting SET "startsAt" = '2030-03-12T18:00:00Z', "durationMin" = 60,
       "timeZone" = 'America/Chicago' WHERE code = $1`,
    [code],
  );
  for (const [timezoneId, words] of [
    ["Africa/Lagos", "Begins Tue, Mar 12, 2030, 7:00 PM to 8:00 PM GMT+1"],
    ["America/Chicago", "Begins Tue, Mar 12, 2030, 1:00 PM to 2:00 PM CDT"],
  ]) {
    const guest = await browser.newContext({
      timezoneId,
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    });
    const page = await guest.newPage();
    await page.goto(`/m/${code}`);
    await expect(page.getByText(words)).toBeVisible();
    await guest.close();
  }
  await host.context.close();
});

test("a passcode is asked before the lobby, and wrong ones are refused", async ({ browser }) => {
  const host = await person(browser, "pchost", "Pat Host");
  const { code } = await schedule(host.page, { title: "Board meeting", passcode: "river42" });
  const guest = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await guest.newPage();
  await page.goto(`/m/${code}`);
  await page.getByLabel("Passcode").fill("wrong1");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That passcode is not right.", { exact: false })).toBeVisible();
  await page.getByLabel("Passcode").fill("river42");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: "Ask to join" })).toBeVisible();
  // The host never needs the passcode.
  await host.page.goto(`/m/${code}`);
  await expect(host.page.getByRole("button", { name: "Start meeting" })).toBeVisible();

  // The passcode counts when really going in, too, and only for the person who gave it.
  test.skip(!process.env.LIVEKIT_URL, "going in needs a LiveKit server (LIVEKIT_URL)");
  await host.page.getByRole("button", { name: "Start meeting" }).click();
  const enter = (request: typeof guest.request) =>
    request.post(`/api/meetings/${code}/enter`, {
      headers: { origin: new URL(page.url()).origin },
      data: { name: "Sneaky" },
    });
  const stranger = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  expect(await (await enter(stranger.request)).json()).toMatchObject({ reason: "passcode" });
  await stranger.close();
  await page.getByLabel("Your name").fill("Gail Guest");
  await page.getByRole("button", { name: "Ask to join" }).click();
  await host.page.getByRole("button", { name: "Admit", exact: true }).click();
  await expect(page.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 20_000,
  });
  await guest.close();
  await host.context.close();
});

test("join box accepts links and codes and explains bad input", async ({ browser }) => {
  const host = await person(browser, "joinbox", "Jo Box");
  await host.page.getByLabel("Meeting or class code, or link").fill("not a code");
  await host.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(host.page.getByText(/This has 8 letters/)).toBeVisible();
  await host.page
    .getByLabel("Meeting or class code, or link")
    .fill("https://connect.app/m/ABC-DEFG-HIJ");
  await host.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(host.page).toHaveURL(/\/m\/abc-defg-hij$/);
  await expect(
    host.page.getByRole("heading", { name: "We can't find that meeting" }),
  ).toBeVisible();
  await host.context.close();
});

test("tips can be closed, and turned off for good (D-026)", async ({ browser }) => {
  const p = await person(browser, "tips", "Tia Tips");
  // A brand new Home only welcomes. Tips come once there is something on it.
  await expect(p.page.locator("main aside")).toHaveCount(0);
  await p.page.goto("/boards");
  await p.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(p.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await p.page.goto("/home");
  await expect(p.page.getByText("Join with a code")).toBeVisible();
  await p.page.getByRole("button", { name: "OK" }).click();
  await expect(p.page.getByText("Invites go straight to calendars")).toBeVisible();
  await p.page.getByRole("button", { name: "No more tips" }).click();
  await expect(p.page.locator("main aside")).toHaveCount(0);
  await p.page.reload();
  await expect(p.page.locator("main aside")).toHaveCount(0);
  await p.context.close();
});

test("Home, Schedule and a meeting page pass accessibility checks", async ({ browser }) => {
  const p = await person(browser, "a11y", "Ali Axe");
  for (const route of ["/home", "/meetings/new", "/meetings"]) {
    await p.page.goto(route);
    const results = await new AxeBuilder({ page: p.page }).withTags(WCAG_TAGS).analyze();
    expect(
      results.violations,
      `${route}: ${JSON.stringify(results.violations.map((v) => v.id))}`,
    ).toEqual([]);
  }
  const { url, code } = await schedule(p.page, { title: "Accessible meeting" });
  for (const route of [url, `/m/${code}`]) {
    await p.page.goto(route);
    const results = await new AxeBuilder({ page: p.page }).withTags(WCAG_TAGS).analyze();
    expect(
      results.violations,
      `${route}: ${JSON.stringify(results.violations.map((v) => v.id))}`,
    ).toEqual([]);
  }
  await p.context.close();
});

test("someone who cannot come says so, from the email or signed in, and the host knows", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const [host, ines, tom] = await Promise.all([
    person(browser, "away-h", "Hope Host"),
    person(browser, "away-i", "Ines Away"),
    browser
      .newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } })
      .then((c) => c.newPage()),
  ]);
  const p = host.page;
  const tomMail = testEmail("away-tom");
  const first = new Date(Date.now() + 2 * 86_400_000);
  const iso = (n: number) => new Date(first.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  const label = (n: number) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(new Date(`${iso(n)}T12:00:00Z`));
  let since = Date.now() - 1000;
  await p.goto("/meetings/new");
  await p.getByLabel("Title").fill("Book club");
  await p.getByLabel("Date").fill(iso(0));
  await p.getByLabel("Start time").fill("10:00");
  await p.getByLabel("Repeat").selectOption("weekly");
  await p.getByLabel("Invite people").fill(`${ines.email}, ${tomMail}`);
  await p.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(p.getByText("2 people got an invitation.")).toBeVisible();
  const url = p.url().split("?")[0]!;

  // Without an account, from the email. Opening the address says nothing yet.
  const mail = await latestEmail(tomMail, /^Invitation: Book club/, since);
  const link = /Can't come\? Tell Hope Host: (\S+)/.exec(mail.text)![1]!;
  await tom.goto(link);
  await expect(tom.getByRole("heading", { name: "Book club" })).toBeVisible();
  const axe = await new AxeBuilder({ page: tom }).withTags(WCAG_TAGS).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await p.goto(url);
  await expect(p.getByText(/^Can't come/)).toHaveCount(0);
  await tom.getByLabel("Which date?").selectOption({ label: label(7) });
  await tom.getByRole("button", { name: "Tell Hope Host" }).click();
  await expect(tom.getByText(`You said you can't come on ${label(7)}.`)).toBeVisible();
  await tom.goto(link.replace(/s=[^&]+/, "s=forged"));
  await expect(tom.getByRole("heading", { name: "This link has ended" })).toBeVisible();

  // Signed in, on the meeting's page.
  await ines.page.goto(url);
  await ines.page.getByRole("button", { name: "I can't come" }).click();
  await ines.page.getByRole("button", { name: "Tell Hope Host" }).click();
  await expect(ines.page.getByText(`You said you can't come on ${label(0)}.`)).toBeVisible();
  await ines.page.goto("/meetings");
  await expect(ines.page.getByText(/you said you can't come/)).toBeVisible();

  await p.goto(url);
  await expect(p.getByText(`Can't come on ${label(7)}`)).toBeVisible();
  await expect(p.getByText(`Can't come on ${label(0)}`)).toBeVisible();
  await p.goto("/meetings");
  await expect(p.getByText(new RegExp(`${ines.email} can't come`))).toBeVisible();
  await p.goto("/notifications");
  await expect(p.getByText(`${tomMail} can't come to Book club`)).toBeVisible();

  // A block is never told: what the host knew stays, and nothing new arrives.
  const [hostId, inesId] = await Promise.all(
    [host.email, ines.email].map(
      async (e) =>
        (await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [e]))[0]!.id,
    ),
  );
  await sql(
    `INSERT INTO user_block ("blockerId", "blockedId", "createdAt") VALUES ($1, $2, now())`,
    [inesId, hostId],
  );
  const hers = await latestEmail(ines.email, /^Invitation: Book club/, since);
  await ines.page.goto(/Can't come\? Tell Hope Host: (\S+)/.exec(hers.text)![1]!);
  await ines.page.getByLabel("Which date?").selectOption({ label: "Every date" });
  await ines.page.getByRole("button", { name: "Tell Hope Host" }).click();
  await expect(ines.page.getByText("You said you can't come on any date.")).toBeVisible();
  await p.goto(url);
  await expect(p.getByText(`Can't come on ${label(0)}`)).toBeVisible();
  await expect(p.getByText(/on any date/)).toHaveCount(0);
  await sql(`DELETE FROM user_block WHERE "blockerId" = $1`, [inesId]);
  await ines.page.getByRole("button", { name: "I can come after all" }).click();
  await expect(ines.page.getByText(`You said you can't come on ${label(0)}.`)).toBeVisible();

  // Taken back, and nothing is left of it.
  await ines.page.goto(url);
  await ines.page.getByRole("button", { name: "I can come after all" }).click();
  await expect(ines.page.getByText(/You said you can't come/)).toHaveCount(0);
  await p.goto(url);
  await expect(p.getByText(`Can't come on ${label(0)}`)).toHaveCount(0);

  // Another time is another question.
  since = Date.now() - 1000;
  await p.getByRole("link", { name: "Edit", exact: true }).click();
  await p.getByLabel("Start time").fill("12:00");
  await p.getByRole("button", { name: "Save changes" }).click();
  await expect(p.getByText("2 people got an email about the change.")).toBeVisible();
  await expect(p.getByText(/^Can't come/)).toHaveCount(0);
  expect((await latestEmail(tomMail, /^New time: Book club/, since)).text).toContain(
    "please say so again",
  );

  // The address ends with the invitation.
  await p.getByRole("link", { name: "Edit", exact: true }).click();
  await p.getByRole("button", { name: `Remove ${tomMail}` }).click();
  await p.getByRole("button", { name: "Save changes" }).click();
  await expect(p.getByText(/told not to come/)).toBeVisible();
  await tom.goto(link);
  await expect(tom.getByRole("heading", { name: "This link has ended" })).toBeVisible();
  for (const c of [p, ines.page, tom]) await c.context().close();
});
