import { expect, type Browser } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// The first hour of someone who has never used a tool like this (D-067).

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1958);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

test("a form is still filled in after a reload, and empty once it was sent", async ({
  browser,
}) => {
  const { page } = await person(browser, "Joseph Forms");
  await page.goto("/meetings/new");
  await page.getByLabel("Title").fill("Sunday call");
  await page.getByLabel("Start time").fill("17:00");
  await expect(page.getByText(/ at 5:00 in the afternoon$/)).toBeVisible();
  await page.getByLabel("Repeat").selectOption("weekly");
  await page.getByLabel("Invite people").fill("maria@example.test,");
  await page.getByText("Security", { exact: true }).click();
  await page.getByLabel("Everyone except you").check();
  // A refused form is still kept when the person looks at another page.
  await page.getByLabel("Date").fill("2020-01-05");
  await page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(page.getByText(/already passed/)).toBeVisible();
  await page.getByRole("link", { name: "Meetings" }).first().click();
  await expect(page).toHaveURL(/\/meetings$/);
  await page.goto("/meetings/new");
  await expect(page.getByText("We kept what you wrote.")).toBeVisible();
  await expect(page.getByLabel("Everyone except you")).toBeChecked();
  await expect(page.getByRole("button", { name: "Remove maria@example.test" })).toBeVisible();
  await page
    .getByLabel("Date")
    .fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await page.reload();
  await expect(page.getByText("We kept what you wrote.")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Sunday call");
  await expect(page.getByLabel("Start time")).toHaveValue("17:00");
  await expect(page.getByLabel("Repeat")).toHaveValue("weekly");
  await expect(page.getByText(/ at 5:00 in the afternoon$/)).toBeVisible();

  await page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sunday call" })).toBeVisible();
  const meeting = page.url();
  await page.goto("/meetings/new");
  await expect(page.getByLabel("Title")).not.toHaveValue("Sunday call");
  await expect(page.getByText("We kept what you wrote.")).toHaveCount(0);

  // Every date or only one: said before it is too late.
  await page.goto(meeting.replace(/\?.*$/, "") + "/edit");
  await page.getByLabel("Start time").fill("18:00");
  await expect(page.getByText("This moves every date from now on.")).toBeVisible();
  await page.getByRole("link", { name: "Move just one date" }).click();
  await expect(page.getByRole("link", { name: "Just one date", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Kept words can be thrown away.
  await page.goto("/classes/new");
  await page.getByLabel("Class name").fill("Birds");
  await page.reload();
  await expect(page.getByLabel("Class name")).toHaveValue("Birds");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.getByLabel("Class name")).toHaveValue("");
});

test("a code read over the phone is understood, and a wrong one says what is wrong", async ({
  browser,
}) => {
  const { page } = await person(browser, "Joseph Codes");
  await page.goto("/meetings");
  const code = page.getByLabel("Meeting or class code, or link");
  const join = page.getByRole("button", { name: "Join", exact: true });
  await code.fill("qqz xxq");
  await join.click();
  await expect(page.getByText(/^This has 6 letters\. A meeting code has 10/)).toBeVisible();
  await expect(code).toHaveValue("qqz xxq");
  await code.fill("QQZ. xxqk. zzv.");
  await join.click();
  await expect(page).toHaveURL(/\/m\/qqz-xxqk-zzv$/);
  await expect(page.getByRole("heading", { name: "We can't find that meeting" })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveValue("qqz-xxqk-zzv");
});

test("the newest message can be taken back, and its words are in the box again", async ({
  browser,
}) => {
  const [{ page: a }, { page: b, email }] = await Promise.all([
    person(browser, "Joseph Words"),
    person(browser, "Anna Reads"),
  ]);
  await a.goto("/messages");
  await a.getByLabel(/email/i).fill(email);
  await a.getByLabel(/email/i).press("Enter");
  await expect(a).toHaveURL(/\/messages\/.+/);
  const box = a.getByRole("textbox", { name: /message/i });
  await box.fill("See you on Sundy");
  await box.press("Enter");
  await expect(a.getByText("See you on Sundy")).toBeVisible();
  await a.getByRole("button", { name: "Take back this message" }).click();
  await a.getByRole("button", { name: "Take back", exact: true }).last().click();
  await expect(box).toHaveValue("See you on Sundy");
  await b.goto(a.url());
  await expect(b.getByText("See you on Sundy")).toHaveCount(0);
});

test("choosing a color on a phone closes the panel", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "the panel of a phone");
  const { page } = await person(browser, "Joseph Draws");
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).first().click();
  await expect(page).toHaveURL(/\/boards\/[0-9a-f-]+/);
  await page.getByTestId("toolbar-freedraw").locator("xpath=..").click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const red = page.getByTestId("color-top-pick-#e03131");
  await expect(page.getByTestId("color-top-pick-transparent")).toBeHidden();
  expect((await red.boundingBox())!.width).toBeGreaterThanOrEqual(40);
  await red.click();
  await expect(red).toHaveCount(0);
});

test("Back asks before it ends a call, and a call rings after the last one ended", async ({
  browser,
}) => {
  databaseUrl();
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  test.setTimeout(90_000);
  const [{ page: a }, { page: b, email }] = await Promise.all([
    person(browser, "Joseph Rings"),
    person(browser, "Anna Answers"),
  ]);
  await a.goto("/messages");
  await a.getByLabel(/email/i).fill(email);
  await a.getByLabel(/email/i).press("Enter");
  await expect(a).toHaveURL(/\/messages\/.+/);
  const talk = a.url();
  await a.getByRole("button", { name: "Call", exact: true }).click();
  const ring = b.getByRole("alertdialog", { name: "Joseph Rings is calling" });
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await ring.getByRole("button", { name: "Voice only" }).click();
  const controls = b.getByRole("toolbar", { name: "Call controls" });
  await expect(controls).toBeVisible();
  await expect(b.locator("video").first()).toBeVisible();

  await b.evaluate(() => window.history.back());
  const ask = b.getByRole("dialog", { name: "End the call?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Stay" }).click();
  await expect(controls).toBeVisible();
  await b.evaluate(() => window.history.back());
  await ask.getByRole("button", { name: "End call" }).click();
  await expect(b.getByRole("heading", { name: "Call ended" })).toBeVisible();

  // Still on that page, and the phone rings again.
  await a.goto(talk);
  await a.getByRole("button", { name: "Call", exact: true }).click();
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await ring.getByRole("button", { name: /decline/i }).click();

  // The call is over: one press goes back to where they came from.
  await b.evaluate(() => window.history.back());
  await expect(b).toHaveURL(/\/home$/);
});
