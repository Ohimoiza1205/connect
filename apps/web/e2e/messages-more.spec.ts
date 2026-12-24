import { expect, test, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";

// D-083: answering one message, reactions, voice messages, and messages that wait for a time.
databaseUrl();
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 15_000 });

async function person(browser: Browser, slug: string, name: string) {
  const ctx = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    permissions: ["microphone"],
  });
  const page = await ctx.newPage();
  const email = testEmail(slug);
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email };
}

/** The open conversation. Beside it, computers show a list that is called Messages too. */
const feed = (p: Page) =>
  p.getByRole("region", { name: "Messages" }).filter({ has: p.locator("ol") });
const box = (p: Page) => p.getByLabel("Message", { exact: true });

async function say(p: Page, words: string) {
  await box(p).fill(words);
  await box(p).press("Enter");
  await expect(feed(p).getByText(words)).toBeVisible();
  await expect(p.getByText("Sending", { exact: true })).toHaveCount(0);
}

/** Opens what can be done with a message, the way this screen does it. */
async function open(p: Page, words: string, phone: boolean) {
  if (phone) await feed(p).getByText(words).first().tap();
  else {
    const row = feed(p)
      .locator("li[data-message]")
      .filter({ has: p.getByRole("paragraph").filter({ hasText: words }) });
    await row.hover();
    await row.getByRole("button", { name: "Answer or react" }).click();
  }
}

async function pair(browser: Browser) {
  const [a, b] = await Promise.all([
    person(browser, "moreanna", "Anna Adler"),
    person(browser, "moreben", "Ben Berg"),
  ]);
  await a.page.goto("/messages");
  await a.page.getByLabel("Name or email address").fill(b.email);
  await a.page.getByRole("button", { name: /^Message / }).click();
  await expect(a.page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  return { a, b, url: a.page.url() };
}

test("answer one message, react to it and send your voice", async ({ browser }, info) => {
  const phone = info.project.name === "phone";
  const { a, b, url } = await pair(browser);
  await say(a.page, "Shall we meet on Friday?");
  await say(a.page, "And who brings the cake?");
  await b.page.goto(url);

  await open(b.page, "Shall we meet on Friday?", phone);
  await b.page.getByRole("button", { name: "Thumbs up" }).click();
  await expect(feed(b.page).getByText("You: Thumbs up")).toBeAttached();
  await open(b.page, "And who brings the cake?", phone);
  await b.page.getByRole("button", { name: "Answer", exact: true }).click();
  await expect(b.page.getByText("Answer to Anna:")).toBeVisible();
  await say(b.page, "I will, chocolate");
  await expect(b.page.getByText("Answer to Anna:")).toHaveCount(0);

  await a.page.reload();
  await expect(feed(a.page).getByText("Ben Berg: Thumbs up")).toBeAttached();
  await expect(
    feed(a.page).getByRole("button", { name: /^Answer to You ?And who brings the cake\?/ }),
  ).toBeVisible();

  // A voice message, heard by the other person.
  await a.page.getByRole("button", { name: "Record a voice message" }).click();
  await expect(a.page.getByText("Recording", { exact: true })).toBeVisible();
  await expect(a.page.getByText("0:02")).toBeVisible();
  await a.page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(a.page.getByRole("button", { name: /^Play voice message, 0:0\d/ })).toBeVisible();
  await b.page.reload();
  await b.page.getByRole("button", { name: /^Play voice message/ }).click();
  await expect(b.page.getByRole("button", { name: /^Pause voice message/ })).toBeVisible();

  // Anna deletes the question: it is gone from Ben's answer too.
  await open(a.page, "And who brings the cake?", phone);
  if (!phone) await a.page.screenshot({ path: "/tmp/shots/messages-desktop.png" });
  else await a.page.screenshot({ path: "/tmp/shots/messages-phone.png" });
  await a.page.getByRole("button", { name: "Delete this message" }).click();
  await a.page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(feed(a.page).getByText("And who brings the cake?")).toHaveCount(0);
  await b.page.reload();
  await expect(feed(b.page).getByText("I will, chocolate")).toBeVisible();
  await expect(feed(b.page).getByText("And who brings the cake?")).toHaveCount(0);

  // Not a recording: refused whatever it says it is.
  const status = await a.page.evaluate(
    async (to) => {
      const fd = new FormData();
      fd.set("file", new Blob(["<script>1</script>"], { type: "audio/webm" }), "voice");
      return (await fetch(`${to}?voice=1`, { method: "POST", body: fd })).status;
    },
    `/api${new URL(url).pathname}/files`,
  );
  expect(status).toBe(415);
});

test("a message waits for its time, and a block stops it", async ({ browser }, info) => {
  const { a, b, url } = await pair(browser);
  const waiting = a.page.getByRole("region", { name: "Waiting to be sent" });
  const wait = async (words: string) => {
    await box(a.page).fill(words);
    await a.page.getByRole("button", { name: "Send later" }).click();
    await a.page.getByRole("button", { name: "Send then" }).click();
    await expect(waiting.getByText(words)).toBeVisible();
    await expect(box(a.page)).toHaveValue("");
  };
  await wait("Happy birthday, Ben!");
  await wait("Are you home?");
  await a.page.screenshot({ path: `/tmp/shots/waiting-${info.project.name}.png` });
  await b.page.goto(url);
  await expect(b.page.getByText("Happy birthday, Ben!")).toHaveCount(0);

  // Sent early, by hand.
  await waiting
    .getByRole("listitem")
    .filter({ hasText: "Are you home?" })
    .getByRole("button", { name: "Send now" })
    .click();
  await expect(feed(a.page).getByText("Are you home?")).toBeVisible();

  // Its time comes.
  const tick = async () => {
    const res = await a.page.request.post("/api/jobs/tick", {
      headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
    });
    expect(res.status()).toBe(200);
  };
  const due = (words: string) =>
    sql(`UPDATE later_message SET "sendAt" = now() - interval '1 minute' WHERE body = $1`, [words]);
  await due("Happy birthday, Ben!");
  await tick();
  await b.page.reload();
  await expect(feed(b.page).getByText("Happy birthday, Ben!")).toHaveCount(1);

  // Ben blocks Anna before the next one goes out.
  await a.page.reload();
  await wait("One more thing");
  await b.page.getByRole("button", { name: "Block or report Anna Adler" }).click();
  await b.page.getByRole("button", { name: "Block Anna Adler" }).click();
  await due("One more thing");
  await tick();
  await a.page.reload();
  await expect(waiting.getByText("Not sent")).toBeVisible();
  await waiting.getByRole("button", { name: "Remove" }).click();
  await expect(waiting).toHaveCount(0);
  await b.page.reload();
  await expect(b.page.getByText("One more thing")).toHaveCount(0);
});
