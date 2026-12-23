import { readFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { finishWelcome, latestEmail, randomIp, signIn, testEmail } from "./helpers";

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
  await page.getByRole("button", { name: "Save and send invites" }).click();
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
  await expect(host.page.getByText(/does not look like a link or code/)).toBeVisible();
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
  await expect(p.page.getByText(/^Tip: /)).toHaveCount(0);
  await p.page.goto("/boards");
  await p.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(p.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await p.page.goto("/home");
  await expect(p.page.getByText("Tip: Join with a code")).toBeVisible();
  await p.page.getByRole("button", { name: "OK" }).click();
  await expect(p.page.getByText("Tip: Invites go straight to calendars")).toBeVisible();
  await p.page.getByRole("button", { name: "Don't show tips again" }).click();
  await expect(p.page.getByText(/^Tip: /)).toHaveCount(0);
  await p.page.reload();
  await expect(p.page.getByText(/^Tip: /)).toHaveCount(0);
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
