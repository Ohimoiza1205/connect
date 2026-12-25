import { expect, type Browser, type Page } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  endForEveryone,
  finishWelcome,
  openPeople,
  randomIp,
  signIn,
  testEmail,
} from "./helpers";
import { test } from "./test";

databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

const phone = () => test.info().project.name === "phone";

async function person(browser: Browser, name: string, year = 1980) {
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

const openNotes = (p: Page) =>
  phone() ? callMenu(p, /^Notes/) : p.getByRole("button", { name: /^Notes/ }).click();

const api = (p: Page, method: string, code: string, body?: unknown) =>
  p.evaluate(
    async ([m, c, b]) =>
      (
        await fetch(`/api/meetings/${c}/notes`, {
          method: m as string,
          ...(b ? { headers: { "Content-Type": "application/json" }, body: b as string } : {}),
        })
      ).status,
    [method, code, body ? JSON.stringify(body) : null] as const,
  );

/** The host lets in whoever is waiting. */
async function admit(host: Page) {
  await host
    .getByRole("button", { name: /^Admit/ })
    .first()
    .click();
}

test("what is written in a call comes home: plan, notes and a to-do for someone else", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const [host, helper, stranger] = await Promise.all([
    person(browser, "Nora Host"),
    person(browser, "Hugo Helper"),
    person(browser, "Stan Stranger"),
  ]);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const code = host.url().split("/m/")[1]!;
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await helper.goto(`/m/${code}`);
  // Outside the call, the notes do not exist as far as anyone can tell.
  expect(await api(helper, "GET", code)).toBe(404);
  await helper.getByRole("button", { name: "Ask to join" }).click();
  await admit(host);
  await expect(helper.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  await openNotes(host);
  await host.getByRole("textbox", { name: "Plan" }).fill("Budget\nSummer trip");
  await host.getByRole("textbox", { name: /Write a note/ }).fill("The bus holds 40");
  await host.getByRole("button", { name: "Add", exact: true }).click();
  await expect(host.getByRole("listitem").filter({ hasText: "The bus holds 40" })).toBeVisible();

  // The other person is told that there is something new, and sees the plan and the note.
  await openNotes(helper);
  await expect(helper.getByText("The bus holds 40")).toBeVisible();
  await expect(helper.getByRole("listitem").filter({ hasText: "Summer trip" })).toBeVisible();
  await expect(helper.getByRole("button", { name: "Change" })).toHaveCount(0);

  // Written the way it is said, with a day.
  await host
    .getByRole("textbox", { name: /Write a note/ })
    .fill("Hugo will book the bus by tomorrow");
  await expect(host.getByLabel("Who")).toHaveValue(/.+/);
  await expect(host.getByLabel("Who").locator("option:checked")).toHaveText("Hugo Helper");
  await host.getByRole("button", { name: "Add", exact: true }).click();
  await expect(helper.getByRole("checkbox", { name: /Book the bus/ })).toBeVisible();

  // Someone who is not the host writes too, and can only take things on themselves.
  await helper.getByRole("textbox", { name: /Write a note/ }).fill("Ask about lunch");
  await helper.getByRole("button", { name: "To-do", exact: true }).click();
  await expect(helper.getByLabel("Who").locator("option")).toHaveText(["Me"]);
  await helper.getByRole("button", { name: "Add", exact: true }).click();
  await expect(host.getByRole("checkbox", { name: /Ask about lunch/ })).toBeVisible();
  expect(
    await api(helper, "POST", code, {
      kind: "todo",
      text: "Do my work",
      ownerId: await host.evaluate(async (c) => {
        const r = await fetch(`/api/meetings/${c}/notes`);
        return ((await r.json()) as { me: string }).me;
      }, code),
      dueOn: null,
    }),
  ).toBe(422);
  // The plan is the host's.
  const day = new Date().toISOString().slice(0, 10);
  expect(await api(helper, "PATCH", code, { plan: "Mine now", day, stamp: "x" })).toBe(403);
  expect(await api(stranger, "GET", code)).toBe(404);
  expect(await api(stranger, "POST", code, { kind: "note", text: "hello" })).toBe(404);

  // Turning chat off turns writing off too.
  await host.getByRole("button", { name: "Close panel" }).click();
  await openPeople(host);
  await host.getByText("Meeting controls").click();
  await host.getByRole("checkbox", { name: /chat/i }).click();
  await expect.poll(() => api(helper, "POST", code, { kind: "note", text: "x" })).toBe(403);
  await host.getByRole("button", { name: "Close panel" }).click();
  await endForEveryone(host);
  await expect(helper.getByText(/ended the meeting/)).toBeVisible();

  // At home: both to-dos wait, one is ticked, and it stays ticked.
  await helper.goto("/home");
  await expect(helper.getByRole("link", { name: /Ask about lunch/ })).toBeVisible();
  const saved = helper.waitForResponse((r) => r.url().endsWith("/api/me/todos") && r.ok());
  await helper.getByRole("checkbox", { name: "Done: Book the bus" }).check();
  await saved;
  await helper.reload();
  await expect(helper.getByRole("link", { name: /Ask about lunch/ })).toBeVisible();
  await expect(helper.getByText("Book the bus")).toHaveCount(0);

  // The meeting's own page keeps it all for both.
  await helper.getByRole("link", { name: /Ask about lunch/ }).click();
  await expect(helper.getByRole("heading", { name: "Notes and to-dos" })).toBeVisible();
  await expect(helper.getByText("The bus holds 40")).toBeVisible();
  await expect(helper.getByRole("checkbox", { name: /Book the bus/ })).toBeChecked();
  await expect(helper.getByRole("textbox")).toHaveCount(0);
  await host.goto(helper.url());
  await host.getByRole("textbox", { name: /Write a note/ }).fill("Paid the deposit");
  await host.getByRole("button", { name: "Add", exact: true }).click();
  await expect(host.getByText("Paid the deposit")).toBeVisible();
});

test("a guest has no notes, and a child cannot be given a to-do by an adult they do not know", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const [host, teen] = await Promise.all([
    person(browser, "Otto Adult"),
    person(browser, "Tia Teen", new Date().getFullYear() - 15),
  ]);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const code = host.url().split("/m/")[1]!;
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await teen.goto(`/m/${code}`);
  await teen.getByRole("button", { name: "Ask to join" }).click();
  await admit(host);
  await expect(teen.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const guest = await (
    await browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    })
  ).newPage();
  await guest.goto(`/m/${code}`);
  await guest.getByLabel("Your name").fill("Gus Guest");
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await admit(host);
  await expect(guest.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await expect(guest.getByRole("button", { name: /^Notes/ })).toHaveCount(0);
  expect(await api(guest, "GET", code)).toBe(401);

  await openNotes(host);
  await host.getByRole("textbox", { name: /Write a note/ }).fill("Tia will send a photo");
  await host.getByRole("button", { name: "To-do", exact: true }).click();
  await expect(host.getByLabel("Who").locator("option")).toHaveText(["Me"]);
});
