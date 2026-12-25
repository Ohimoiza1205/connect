import { expect, type Browser } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

test("a call takes one press to make and one to answer, and hanging up ends it for both", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [{ page: ada }, { page: ben, email }] = await Promise.all([
    person(browser, "Ada Caller"),
    person(browser, "Ben Callee"),
  ]);
  await ada.goto("/messages");
  await ada.getByLabel(/email/i).fill(email);
  await ada.getByLabel(/email/i).press("Enter");
  await expect(ada).toHaveURL(/\/messages\/.+/);
  const talk = ada.url();

  // Answered with voice only: Ben hears and sees, and stays unseen.
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await expect(ada.getByRole("heading", { name: "Ben Callee" })).toBeVisible();
  const ring = ben.getByRole("alertdialog", { name: "Ada Caller is calling" });
  await expect(ring).toBeVisible({ timeout: 15_000 });
  // A key pressed while typing somewhere else must not answer.
  await ben.keyboard.press("Space");
  await expect(ring).toBeVisible();
  await ring.getByRole("button", { name: "Voice only" }).click();
  const controls = (p: typeof ada) => p.getByRole("toolbar", { name: "Call controls" });
  await expect(controls(ben)).toBeVisible();
  await expect(ben.getByRole("button", { name: "Start video" })).toBeVisible();
  await expect(ben.getByRole("button", { name: "Mute" })).toBeVisible();
  await expect(ada.getByRole("button", { name: "Stop video" })).toBeVisible();
  await expect(ben.locator("video").first()).toBeVisible();

  await ben.getByRole("button", { name: "End call" }).click();
  for (const p of [ada, ben]) {
    await expect(p.getByRole("heading", { name: "Call ended" })).toBeVisible();
  }

  // The old address opens nothing any more, and never a camera.
  const link = ada.url();
  await ada.goto(link);
  await expect(ada.getByText("This call has ended.")).toBeVisible();

  // Hanging up before an answer stops the ringing and leaves word.
  await ada.goto(talk);
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await ben.getByRole("link", { name: "Back to Home" }).click();
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await ada.getByRole("button", { name: "End call" }).click();
  await expect(ada.getByRole("button", { name: "Call again" })).toBeVisible();
  await expect(ring).toHaveCount(0, { timeout: 15_000 });
  await ben.goto("/notifications");
  // The missed call leads to the person, and stands there with the calls before it.
  await ben.getByRole("link", { name: /Missed call from Ada Caller/ }).click();
  const log = ben.getByRole("region", { name: "Messages" }).or(ben.getByRole("log"));
  await expect(ben).toHaveURL(/\/messages\/[0-9a-f-]+$/);
  await expect(log.getByText(/^Missed call, /)).toBeVisible();
  await expect(log.getByText(/^Called you, /).first()).toBeVisible();
  await expect(ben.getByRole("button", { name: "Call", exact: true })).toBeVisible();
  await ben.goto("/notifications");
  await expect(ben.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
});

test("a call that is given up for another one was missed, and a reply does not hide it", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [{ page: xena }, { page: yara, email: y }, { page: zoe, email: z }] = await Promise.all([
    person(browser, "Xena Caller"),
    person(browser, "Yara Writer"),
    person(browser, "Zoe Drawer"),
  ]);
  const open = async (email: string) => {
    await xena.goto("/messages");
    await xena.getByLabel(/email/i).fill(email);
    await xena.getByLabel(/email/i).press("Enter");
    await expect(xena).toHaveURL(/\/messages\/.+/);
    return new URL(xena.url()).pathname;
  };
  const toYara = await open(y);
  const toZoe = await open(z);
  await xena.goto(toYara);
  await xena.getByRole("button", { name: "Call", exact: true }).click();
  const rings = (p: typeof xena) => p.getByRole("alertdialog", { name: "Xena Caller is calling" });
  await expect(rings(yara)).toBeVisible({ timeout: 15_000 });
  // Yara writes back while it rings.
  await yara.goto(toYara);
  await yara.getByRole("textbox", { name: /message/i }).fill("In a meeting, later?");
  await yara.keyboard.press("Enter");
  await expect(yara.getByRole("log").or(yara.locator("main")).first()).toContainText(
    "In a meeting, later?",
  );
  await yara.goto("/messages");
  await expect(yara.getByRole("link", { name: /Xena Caller/ })).toContainText("In a meeting");

  // Zoe is drawing. It rings on a whiteboard too.
  await zoe.goto("/boards");
  await zoe
    .getByRole("button", { name: /new whiteboard/i })
    .first()
    .click();
  await expect(zoe).toHaveURL(/\/boards\/[0-9a-f-]{36}/);
  await xena.goto(toZoe);
  await xena.getByRole("button", { name: "Call", exact: true }).click();
  await expect(rings(zoe)).toBeVisible({ timeout: 15_000 });

  // For Yara that was a missed call. The list notices by itself, and looking at it settles it.
  await expect(rings(yara)).toHaveCount(0, { timeout: 15_000 });
  await yara.goto("/notifications");
  await yara.getByRole("link", { name: /Missed call from Xena Caller/ }).click();
  await expect(yara).toHaveURL(new RegExp(toYara));
  await expect(yara.getByText(/^Missed call, /)).toBeVisible();
  await yara.waitForTimeout(1500);
  await yara.goto("/notifications");
  await expect(yara.getByText(/Missed call from Xena/)).toBeVisible();
  await expect(yara.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
});

test("an answer that got lost can be pressed again, and one that came too late says so", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [{ page: ada }, { page: ben, email }] = await Promise.all([
    person(browser, "Ada Caller"),
    person(browser, "Ben Callee"),
  ]);
  await ada.goto("/messages");
  await ada.getByLabel(/email/i).fill(email);
  await ada.getByLabel(/email/i).press("Enter");
  await expect(ada).toHaveURL(/\/messages\/.+/);
  const talk = ada.url();
  const ring = ben.getByRole("alertdialog", { name: "Ada Caller is calling" });

  // Ada hangs up while the answer is on its way.
  let arrive = () => {};
  const underway = new Promise<void>((r) => (arrive = r));
  await ben.route("**/api/calls/*/answer", async (route) => {
    await underway;
    await route.continue();
  });
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await ring.getByRole("button", { name: "Voice only" }).click();
  await ada.getByRole("button", { name: "End call" }).click();
  await expect(ada.getByRole("button", { name: "Call again" })).toBeVisible();
  arrive();
  await expect(ben.getByText("Ada Caller is no longer calling.")).toBeVisible();
  await ben.unroute("**/api/calls/*/answer");

  // The server hears the answer, and Ben's page does not hear that it did.
  await ada.goto(talk);
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await ben.route("**/api/me/pulse", (route) => route.abort());
  await ben.route(
    "**/api/calls/*/answer",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await ring.getByRole("button", { name: "Voice only" }).click();
  await expect(ring.getByRole("alert")).toBeVisible();
  await ring.getByRole("button", { name: "Voice only" }).click();
  await expect(ben.getByRole("toolbar", { name: "Call controls" })).toBeVisible({
    timeout: 20_000,
  });
});

test("someone who is in a call sees who else is calling, and can say no or change over", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const [{ page: ada }, { page: ben, email }] = await Promise.all([
    person(browser, "Ada Caller"),
    person(browser, "Ben Callee"),
  ]);
  const controls = (p: typeof ada) => p.getByRole("toolbar", { name: "Call controls" });
  await ben.getByRole("button", { name: "New meeting" }).click();
  await ben.getByRole("button", { name: "Start meeting" }).click();
  await expect(controls(ben)).toBeVisible();

  await ada.goto("/messages");
  await ada.getByLabel(/email/i).fill(email);
  await ada.getByLabel(/email/i).press("Enter");
  await expect(ada).toHaveURL(/\/messages\/.+/);
  await ada.getByRole("button", { name: "Call", exact: true }).click();
  const waiting = ben.getByRole("alert").filter({ hasText: "Ada Caller is calling you" });
  await expect(waiting).toBeVisible({ timeout: 20_000 });
  await waiting.getByRole("button", { name: "Not now" }).click();
  await expect(ada.getByText("Ben can't talk right now")).toBeVisible({ timeout: 15_000 });
  await expect(waiting).toHaveCount(0);
  await expect(controls(ben)).toBeVisible();

  await ada.getByRole("button", { name: "End call" }).click();
  await ada.getByRole("button", { name: "Call again" }).click();
  await expect(waiting).toBeVisible({ timeout: 20_000 });
  await waiting.getByRole("button", { name: "Leave and talk to Ada" }).click();
  await expect(ben.getByText("Ada Caller", { exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(ada.locator("video").first()).toBeVisible({ timeout: 20_000 });
  await expect(controls(ben).getByRole("button", { name: "End call" })).toBeVisible();
});
