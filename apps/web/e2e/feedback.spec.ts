import { expect } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import {
  callMenu,
  databaseUrl,
  finishWelcome,
  latestEmail,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";
import { test } from "./test";

// "Send feedback" from any page, and the place in Admin where it is read and answered (D-090).
databaseUrl();
test.describe.configure({ timeout: 120_000 });

test("someone writes, the owner answers, and the answer arrives by email", async ({
  page,
  browser,
}) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  const email = testEmail("tells");
  await signIn(page, email);
  await finishWelcome(page, "Tess Tells", 3, 1988);
  await expect(page).toHaveURL(/\/home$/);
  const words = `The bell is silent ${Date.now()}`;

  await page.goto("/meetings?secret=diary");
  const more = page.getByRole("button", { name: "More", exact: true });
  if (await more.isVisible()) await more.click();
  const opener = page.getByRole("button", { name: "Send feedback" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Send feedback" });
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Write a few words first.");
  await dialog.getByLabel("What happened?").fill(words);

  // The line drops: nothing typed is lost, and pressing again sends it once.
  let lost = true;
  await page.route("**/api/feedback", async (route) => {
    if (!lost) return route.continue();
    lost = false;
    await route.fetch();
    await route.abort();
  });
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Not sent.");
  await expect(dialog.getByLabel("What happened?")).toHaveValue(words);
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Thank you");
  const kept = await sql('SELECT page, browser, kind FROM "feedback" WHERE text = $1', [words]);
  expect(kept).toEqual([
    { page: "/meetings", browser: expect.stringMatching(/Chrome/), kind: "problem" },
  ]);

  const admin = await browser.newPage({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  await joinFromInvite(admin, await ownerInvitePath(testEmail("reads")), "Rhea Reads");
  await admin.goto("/admin/feedback");
  // Other tests write feedback too: the newest is on the last page.
  const last = admin.getByText(/^Page \d+ of/);
  if (await last.isVisible())
    await admin.goto(`/admin/feedback?page=${/of (\d+)/.exec((await last.textContent())!)![1]}`);
  const row = admin.getByRole("listitem").filter({ hasText: words });
  await expect(row).toContainText("Tess Tells");
  await expect(row).toContainText("On /meetings");
  await row.getByRole("button", { name: "Send answer" }).click();
  await expect(row.getByRole("alert")).toHaveText("Write your answer first.");
  const began = Date.now() - 1000;
  await row.getByLabel(/^Answer Tess Tells/).fill("Turn the sound on in Settings.");
  await row.getByRole("button", { name: "Send answer" }).click();
  await expect(admin.getByRole("status", { name: "Result" })).toContainText("on its way");
  await expect(row).toHaveCount(0);
  const mail = await latestEmail(email, /answer to your feedback/, began);
  expect(mail.text).toContain("Turn the sound on in Settings.");
  expect(mail.text).toContain(words);
  await admin.goto("/admin/feedback?show=done");
  const settled = admin.getByRole("listitem").filter({ hasText: words });
  await expect(settled).toContainText("Turn the sound on in Settings.");
  await settled.getByRole("button", { name: "Open again" }).click();
  await expect(settled).toHaveCount(0);
  await admin.close();
});

test("in a call, feedback does not end the call", async ({ page }) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await signIn(page, testEmail("incall"));
  await finishWelcome(page, "Ina Call", 3, 1988);
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole("button", { name: "New meeting" }).click();
  await page.getByRole("button", { name: "Start meeting" }).click();
  await expect(page.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await callMenu(page, "Send feedback");
  const words = `No sound ${Date.now()}`;
  await page.getByLabel("What happened?").fill(words);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Thank you. It was sent")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  expect(await sql('SELECT page FROM "feedback" WHERE text = $1', [words])).toEqual([
    { page: "/m/[id]" },
  ]);
});

test("without an account it works too, with limits", async ({ request, baseURL }) => {
  const from = randomIp();
  const text = `A guest ${Date.now()}-${from}`;
  const send = (data: object, headers: Record<string, string> = {}) =>
    request.post("/api/feedback", {
      data: { kind: "idea", text, page: "/m/abc-defg-hij", ...data },
      headers: { origin: baseURL!, "x-forwarded-for": from, ...headers },
    });
  expect((await send({}, { origin: "https://evil.example" })).status()).toBe(403);
  expect((await send({ kind: "praise" })).status()).toBe(400);
  expect((await send({ text: " " })).status()).toBe(400);
  expect((await send({ text: "x".repeat(2001) })).status()).toBe(400);
  for (let i = 0; i < 10; i++) expect((await send({})).status()).toBe(200);
  expect((await send({})).status()).toBe(429);
  const rows = await sql('SELECT DISTINCT "userId", page FROM "feedback" WHERE text = $1', [text]);
  expect(rows).toEqual([{ userId: null, page: "/m/[id]" }]);
  await sql('DELETE FROM "feedback" WHERE text = $1', [text]);
});

test("staff without the right cannot read it", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "one browser is enough for Admin");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await joinFromInvite(page, await ownerInvitePath(testEmail("ops"), "operations"), "Otto Ops");
  const res = await page.goto("/admin/feedback");
  expect(res!.status()).toBe(403);
});
