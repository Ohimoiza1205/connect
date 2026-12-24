import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  endForEveryone,
  finishWelcome,
  openPeople,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";

// D-081: polls, questions with votes, a shared timer, reactions and one person shown large.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 110_000 });
test.use({ actionTimeout: 15_000 });

/** Asks from inside the page, as the page itself does. */
const post = (page: Page, api: string, data: object) =>
  page.evaluate(
    async ([url, body]) => {
      const res = await fetch(url!, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body!,
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    [api, JSON.stringify(data)],
  );

const open = async (browser: Browser, phone: boolean) =>
  (
    await browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
      ...(phone ? { viewport: { width: 390, height: 844 } } : {}),
    })
  ).newPage();

test("a poll, a question, a timer and a reaction in one call", async ({ browser }, info) => {
  const phone = info.project.name === "phone";
  const [host, mia] = await Promise.all([open(browser, phone), open(browser, phone)]);
  await signIn(host, testEmail("askhost"));
  await finishWelcome(host, "Hana Host", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.url();
  const api = `/api/meetings/${link.split("/").at(-1)}/activities`;
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await mia.goto(link);
  await mia.getByLabel("Your name").fill("Mia Moss");
  await mia.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Admit", exact: true }).click({ timeout: 30_000 });
  await expect(mia.getByText("Hana Host", { exact: true })).toBeVisible({ timeout: 20_000 });

  // A quiz question with a right answer, which is not told before it closes.
  await callMenu(host, /^Polls and questions/);
  await host.getByRole("button", { name: "New poll" }).click();
  await host.getByLabel("Question", { exact: true }).fill("What is 7 times 8?");
  await host.getByLabel("Answer 1", { exact: true }).fill("54");
  await host.getByLabel("Answer 2", { exact: true }).fill("56");
  await host.getByLabel("It has a right answer").check();
  await host.getByLabel("Answer 2 is right").check();
  await host.getByRole("button", { name: "Ask now" }).click();
  const card = mia.getByRole("region", { name: "Poll", exact: true });
  await expect(card).toContainText("What is 7 times 8?");
  const before = (await post(mia, api, { do: "read" })).body;
  expect(before.polls[0]).toMatchObject({ mine: null, state: "open" });
  expect(before.polls[0].correct ?? null).toBeNull();
  expect(before.polls[0].counts ?? null).toBeNull();
  await mia.screenshot({ path: `/tmp/shots/poll-${info.project.name}.png` });
  await card.getByRole("button", { name: "56" }).click();
  await expect(card).toHaveCount(0);
  await expect(host.getByText("Open, 1 answer, with a right answer")).toBeVisible();
  // Somebody who is not a host cannot do what a host does.
  const poll = before.polls[0].id;
  for (const data of [
    { do: "close", id: poll },
    { do: "delete", id: poll },
    { do: "timer", seconds: 60 },
  ])
    expect((await post(mia, api, data)).status).toBe(403);
  await host.getByRole("button", { name: "Close and show results" }).click();
  const results = mia.getByRole("region", { name: "Poll results" });
  await expect(results).toContainText("56 (right) (you)");
  await results.getByRole("button", { name: "Close results" }).click();
  expect((await post(mia, api, { do: "vote", id: poll, choices: [0] })).status).toBe(409);

  // A question from the guest, a vote from the host, and the answer.
  await callMenu(mia, /^Polls and questions/);
  await mia.getByRole("button", { name: /^Questions/ }).click();
  await mia.getByLabel("Your question").fill("Is this in the test?");
  await mia.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(
    mia.getByRole("listitem").getByText("Is this in the test?", { exact: true }),
  ).toBeVisible();
  await expect(mia.getByRole("button", { name: "Timer" })).toHaveCount(0);
  await host.getByRole("button", { name: /^Questions/ }).click();
  await host.getByRole("button", { name: /I want to know this too/ }).click();
  await host.getByRole("button", { name: "Answered" }).click();
  await expect(mia.getByText("You, answered")).toBeVisible();
  await expect(mia.getByRole("button", { name: /I want to know this too/ })).toContainText("1");

  // The timer is the same for everyone, and stops for everyone.
  await host.getByRole("button", { name: "Timer" }).click();
  await host.getByRole("button", { name: "5 min", exact: true }).click();
  await expect(host.getByRole("timer")).toContainText(/4:5\d|5:00/);
  await mia.getByRole("button", { name: "Close panel" }).click();
  await expect(mia.getByRole("timer")).toContainText(/4:[45]\d|5:00/);
  await host.screenshot({ path: `/tmp/shots/timer-${info.project.name}.png` });
  await host.getByRole("button", { name: "Stop the timer" }).click();
  await expect(mia.getByRole("timer")).toHaveCount(0);
  await host.getByRole("button", { name: "Close panel" }).click();

  // A reaction arrives with a name and goes away by itself.
  if (await mia.getByRole("button", { name: "React", exact: true }).isVisible())
    await mia.getByRole("button", { name: "React", exact: true }).click();
  else await mia.getByRole("button", { name: /^More/ }).click();
  await mia.getByRole("button", { name: "Applause" }).filter({ visible: true }).click();
  await expect(host.getByText("👏")).toBeVisible();
  await expect(host.getByText("👏").filter({ visible: true })).toHaveCount(0, { timeout: 8000 });

  // One person large for everyone, and somebody picked at random.
  await openPeople(host);
  await host.getByRole("button", { name: "Pick someone at random" }).click();
  await expect(host.getByText("Mia Moss (Guest) was picked.")).toBeVisible();
  await expect(mia.getByText("You were picked. It is your turn.")).toBeVisible();
  await host.getByRole("button", { name: /^More options for Mia/ }).click();
  await host.getByRole("button", { name: "Show large for everyone", exact: true }).click();
  await expect(mia.getByRole("region", { name: "Shown large" })).toBeVisible();

  await host.getByRole("button", { name: "Close panel" }).click();
  await endForEveryone(host);
  // Afterwards the host finds what was asked on the page of the meeting.
  const rows = await sql<{ id: string }>("select id from meeting where code = $1", [
    link.split("/").at(-1),
  ]);
  await host.goto(`/meetings/${rows[0]!.id}`);
  const asked = host.getByRole("region", { name: "Polls and questions" });
  await expect(asked).toContainText("56 (right)");
  await expect(asked).toContainText("Is this in the test?");
});
