import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// What people do when things go wrong: mistakes in forms, no connection, two presses, two calls.
databaseUrl();

async function person(browser: Browser, name: string, year = 1980) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, year);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email, ctx };
}

async function newClass(page: Page, name: string) {
  await page.goto("/classes/new");
  await page.getByLabel("Class name").fill(name);
  await page.getByRole("button", { name: "Create class" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return {
    url: page.url(),
    code: (await page.getByTestId("class-code").textContent())!.trim(),
  };
}

const wide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("a mistake, a lost connection or a double press never costs a teacher their words", async ({
  browser,
}) => {
  const { page, ctx } = await person(browser, "Tess Teacher");
  const { url } = await newClass(page, "Naturwissenschaftsunterrichtsvorbereitung");

  await page.goto(`${url}/assignments/new`);
  await page.getByLabel("Title").fill("Lab report");
  await page.getByLabel("Instructions (optional)").fill("Measure ten times.");
  await page.getByLabel("Points").fill("-5");
  await page.getByRole("button", { name: /Create|Assign/ }).click();
  await expect(page.getByText(/Points must be a whole number/)).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Lab report");
  await expect(page.getByLabel("Instructions (optional)")).toHaveValue("Measure ten times.");
  await expect(page.getByLabel("Points")).toHaveValue("-5");

  await page.goto(url);
  const box = page.getByLabel("Share something with your class");
  await box.fill("Bring goggles on Monday.");
  await ctx.setOffline(true);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText(/Not sent\. Check your connection/)).toBeVisible();
  await expect(box).toHaveValue("Bring goggles on Monday.");
  await ctx.setOffline(false);

  // Still there after looking at another page.
  await page.getByRole("link", { name: "Classwork" }).click();
  await expect(page.getByRole("heading", { name: "Assignments" })).toBeVisible();
  await page.getByRole("link", { name: "Stream" }).click();
  await expect(box).toHaveValue("Bring goggles on Monday.");
  await page.getByRole("button", { name: "Post", exact: true }).dblclick();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(box).toHaveValue("");
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(1);

  // One very long word fits the smallest phone.
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of [url, "/home", "/classes"]) {
    await page.goto(path);
    expect(await wide(page), path).toBeLessThanOrEqual(0);
  }
});

test("work a student took back is not returned from an old page", async ({ browser }) => {
  test.setTimeout(60_000);
  const [{ page: teacher }, { page: student }] = await Promise.all([
    person(browser, "Tara Teacher"),
    person(browser, "Sam Student"),
  ]);
  const { url, code } = await newClass(teacher, "Chemistry");
  await teacher.goto(`${url}/assignments/new`);
  await teacher.getByLabel("Title").fill("Titration");
  await teacher.getByLabel("Points").fill("10");
  await teacher.getByRole("button", { name: /Create|Assign/ }).click();
  await expect(teacher.getByRole("heading", { name: "Titration" })).toBeVisible();

  await student.goto(`/classes/join/${code}`);
  await student.getByRole("button", { name: "Join class" }).click();
  await expect(student).toHaveURL(/\/classes\/[0-9a-f-]{36}$/);
  // New work shows in the stream, where a student lands.
  await student.getByRole("link", { name: /Titration/ }).click();
  await student.getByLabel("Your answer").fill("Pink at 24 ml.");
  await student.getByRole("button", { name: "Turn in", exact: true }).click();
  await expect(student.getByRole("button", { name: "Take back to change" })).toBeVisible();

  await teacher.reload();
  await teacher
    .getByRole("link", { name: /Sam Student/ })
    .first()
    .click();
  await expect(teacher.getByText("Pink at 24 ml.")).toBeVisible();
  await student.getByRole("button", { name: "Take back to change" }).click();
  await student.getByLabel("Your answer").fill("PRIVATE second thoughts");
  await teacher.getByRole("textbox", { name: /^Grade/ }).fill("7");
  await teacher.getByRole("button", { name: "Return", exact: true }).click();
  await expect(teacher.getByText(/took this back to change it. Your grade is kept/)).toBeVisible();
  await expect(teacher.getByText("second thoughts")).toHaveCount(0);

  // A grade for work on paper is possible, and does not open what the student is writing.
  await teacher.reload();
  await teacher.getByRole("button", { name: "Return", exact: true }).click();
  await expect(teacher.getByText("Graded without work turned in on Connect.")).toBeVisible();
  await expect(teacher.getByText("second thoughts")).toHaveCount(0);
  await student.reload();
  await expect(student.getByText("out of 10")).toBeVisible();

  // The points cannot drop below a grade someone has.
  await teacher.goto(student.url() + "/edit");
  await teacher.getByLabel("Points").fill("5");
  await teacher.getByRole("button", { name: "Save" }).click();
  await expect(teacher.getByText(/already has a grade of 7/)).toBeVisible();
});

test("two people who call each other meet, and a note waits for someone who did not answer", async ({
  browser,
}) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  test.setTimeout(150_000);
  const [{ page: ada }, { page: ben, email }] = await Promise.all([
    person(browser, "Ada Caller"),
    person(browser, "Ben Callee"),
  ]);
  await ada.goto("/messages");
  await ada.getByLabel("Name or email address").fill(email);
  await ada.getByRole("button", { name: `Message ${email}` }).click();
  await expect(ada).toHaveURL(/\/messages\/.+/);
  await ben.goto(ada.url());
  const call = (p: Page) => p.getByRole("button", { name: "Call", exact: true });
  await expect(call(ben)).toBeVisible();
  await Promise.all([call(ada).click(), call(ben).click()]);
  for (const p of [ada, ben]) {
    await expect(p.locator("video")).toHaveCount(2, { timeout: 30_000 });
  }
  expect(ada.url()).toBe(ben.url());
  await ada.getByRole("button", { name: "End call" }).click();
  await expect(ben.getByRole("heading", { name: "Call ended" })).toBeVisible();

  // Nobody answers: a note, and Ben finds it on Home with one press to call back.
  await ben.goto("about:blank");
  await ada.getByRole("button", { name: "Call again" }).click();
  await ada.getByLabel("Leave Ben a note").fill("Call me after dinner", { timeout: 80_000 });
  await ada.getByRole("button", { name: "Send", exact: true }).click();
  await expect(ada.getByText("Ben will see your note.")).toBeVisible();
  await ben.goto("/home");
  await expect(ben.getByText("Missed call. Call me after dinner")).toBeVisible();
  await ben.getByRole("button", { name: "Call back" }).click();
  await expect(ben.getByRole("heading", { name: "Ada Caller" })).toBeVisible();
});

test("a computer whose clock is hours wrong still shows what is next", async ({ browser }) => {
  const { page } = await person(browser, "Cleo Clock");
  await page.goto("/meetings/new");
  await page.getByLabel("Title").fill("Right on time");
  const soon = new Date(Date.now() + 8 * 60_000).toISOString();
  await page.getByLabel("Date").fill(soon.slice(0, 10));
  await page.getByLabel("Start time").fill(soon.slice(11, 16));
  await page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  for (const hours of [3, -3]) {
    const wrong = await page.context().newPage();
    await wrong.addInitScript((ms) => {
      const real = Date.now.bind(Date);
      const Real = Date;
      window.Date = new Proxy(Real, {
        construct: (t, args) => Reflect.construct(t, args.length ? args : [real() + ms]),
        get: (t, k) => (k === "now" ? () => real() + ms : Reflect.get(t, k)),
      });
    }, hours * 3_600_000);
    await wrong.goto("/home");
    // The app has asked the server for the time by then.
    await wrong.waitForResponse((r) => r.url().endsWith("/api/me/next"));
    await expect(wrong.getByText(/^(Starts )?in [5-8] min/i).first()).toBeVisible();
    await wrong.close();
  }
});
