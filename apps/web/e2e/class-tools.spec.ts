import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// D-083: quizzes that mark themselves, grading tables, saved comments, things that are given out
// later, topics, copies for another class and attendance.
databaseUrl();
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 15_000 });

async function person(browser: Browser, slug: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail(slug));
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

async function newClass(t: Page, name: string) {
  await t.goto("/classes/new");
  await t.getByLabel("Class name").fill(name);
  await t.getByRole("button", { name: "Create class" }).click();
  await expect(t.getByRole("heading", { level: 1, name })).toBeVisible();
  return t.url();
}

async function pair(browser: Browser) {
  const [t, s] = await Promise.all([
    person(browser, "toolteacher", "Tia Teacher"),
    person(browser, "toolstudent", "Sol Student"),
  ]);
  const url = await newClass(t, "Physics");
  const code = (await t.getByTestId("class-code").textContent())!.trim();
  await s.goto(`/classes/join/${code}`);
  await s.getByRole("button", { name: "Join class" }).click();
  await expect(s.getByRole("heading", { level: 1, name: "Physics" })).toBeVisible();
  return { t, s, url };
}

/** What the background worker does every minute. */
async function tick(page: Page) {
  const res = await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
  });
  expect(res.status()).toBe(200);
}

test("homework from ready-made questions grades itself", async ({ browser }, info) => {
  const { t, s, url } = await pair(browser);
  await t.goto(`${url}/assignments/new`);
  await t.getByLabel("Title", { exact: true }).fill("Equations");
  await t.getByRole("button", { name: "Self-grading quiz" }).click();
  await t.getByRole("button", { name: "Math and physics questions" }).click();
  const picker = t.getByRole("region", { name: "Math and physics questions" });
  await picker.getByLabel("Topic").selectOption({ label: "Equations" });
  await picker.getByLabel("Level").selectOption("harder");
  if (process.env.PICTURES)
    await t.screenshot({ path: `/tmp/s/quiz-${info.project.name}.png`, fullPage: true });
  await picker.getByRole("button", { name: "Add to quiz" }).click();
  // The empty first question made room.
  await expect(t.getByRole("group", { name: /^Question \d$/ })).toHaveCount(4);
  await expect(t.getByText("4 points together")).toBeVisible();
  const right: string[] = [];
  for (const box of await t.getByLabel("Right number").all()) right.push(await box.inputValue());
  await t.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t.getByRole("heading", { level: 2, name: "Equations" })).toBeVisible();

  await s.goto(t.url());
  const fields = s.getByRole("textbox", { name: /What is x/ });
  await expect(fields).toHaveCount(4);
  await fields.nth(0).fill(`x = ${right[0]}`);
  await fields.nth(1).fill(right[1]!.replace("-", "\u2212"));
  await fields.nth(2).fill(right[2]!);
  await fields.nth(3).fill("999");
  if (process.env.PICTURES)
    await s.screenshot({ path: `/tmp/s/ask-${info.project.name}.png`, fullPage: true });
  await s.getByRole("button", { name: "Turn in", exact: true }).click();
  await expect(s.getByText("1 of 1")).toHaveCount(3);
  await expect(s.getByText("0 of 1")).toHaveCount(1);
  if (process.env.PICTURES)
    await s.screenshot({ path: `/tmp/s/result-${info.project.name}.png`, fullPage: true });
});

test("a quiz marks itself, and a longer answer waits for the teacher", async ({ browser }) => {
  const { t, s, url } = await pair(browser);
  await t.goto(`${url}/assignments/new`);
  await t.getByLabel("Title", { exact: true }).fill("Forces quiz");
  await t.getByRole("button", { name: "Self-grading quiz" }).click();
  const one = t.getByRole("group", { name: "Question 1" });
  await one.getByLabel("Text of question 1").fill("What pulls an apple down?");
  await one.getByLabel("Choice 1", { exact: true }).fill("Gravity");
  await one.getByLabel("Choice 2", { exact: true }).fill("Friction");
  await t.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t.getByText("Question 1: mark the right answer.")).toBeVisible();
  await one.getByLabel("Choice 1 is right").check();
  await one.getByLabel("Worth of question 1").fill("2");
  await t.getByRole("button", { name: "Add a question" }).click();
  const two = t.getByRole("group", { name: "Question 2" });
  await two.getByLabel("Kind of question 2").selectOption("number");
  await two.getByLabel("Text of question 2").fill("How strong is it, in m/s²?");
  await two.getByLabel("Right number").fill("9,81");
  await two.getByLabel("Give or take").fill("0.1");
  await t.getByRole("button", { name: "Add a question" }).click();
  const three = t.getByRole("group", { name: "Question 3" });
  await three.getByLabel("Kind of question 3").selectOption("long");
  await three.getByLabel("Text of question 3").fill("Why do we not feel it?");
  await three.getByLabel("Worth of question 3").fill("5");
  await expect(t.getByText("8 points together")).toBeVisible();

  // A reload keeps the questions.
  await t.reload();
  await expect(t.getByText("We kept what you wrote.")).toBeVisible();
  await expect(t.getByLabel("Text of question 3")).toHaveValue("Why do we not feel it?");
  await expect(t.getByLabel("Right number")).toHaveValue("9.81");
  await t.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t.getByRole("heading", { level: 2, name: "Forces quiz" })).toBeVisible();
  const quizUrl = t.url();

  // The student's page says nothing about what is right.
  await s.goto(quizUrl);
  await expect(s.getByText("What pulls an apple down?")).toBeVisible();
  const html = await (await s.request.get(quizUrl)).text();
  expect(html).not.toContain("9.81");
  expect(html).not.toMatch(/"right"|right\\":/);
  await s.getByRole("radio", { name: "Gravity" }).check();
  await s.getByRole("textbox", { name: /How strong is it/ }).fill("9.8");
  await expect(s.getByText("Saved", { exact: true })).toBeVisible();
  await s.reload();
  await expect(s.getByRole("radio", { name: "Gravity" })).toBeChecked();
  await expect(s.getByRole("button", { name: "Turn in, 1 not answered" })).toBeVisible();
  await s.getByRole("textbox", { name: /Why do we not/ }).fill("Because we fall with it.");
  await s.getByRole("button", { name: "Turn in", exact: true }).click();
  await expect(s.getByText("2 of 2")).toBeVisible();
  await expect(s.getByText("1 of 1")).toBeVisible();
  await expect(s.getByText("Not marked yet")).toBeVisible();
  await expect(s.getByRole("button", { name: "Take back to change" })).toHaveCount(0);

  // The teacher marks what is left, and the grade adds itself up.
  await t.goto(quizUrl);
  await expect(t.getByText("1 of 1 right").first()).toBeVisible();
  await t.getByRole("link", { name: "Grade 1 student" }).click();
  await expect(t.getByText("Because we fall with it.")).toBeVisible();
  await t.getByLabel("Points for question 3, out of 5").fill("3.5");
  await t.getByLabel("Points for question 3, out of 5").press("Enter");
  await expect(t.getByLabel("Grade (out of 8)")).toHaveValue("6.5");
  await t.getByLabel("Feedback").fill("Say what falling freely means.");
  await t.getByRole("button", { name: "Save this comment" }).click();
  await expect(t.getByText("Saved for next time.")).toBeVisible();
  await expect(t.getByText(/Kept as a draft/)).toBeVisible();
  await t.getByRole("button", { name: "Return", exact: true }).click();
  await expect(t.getByText("Returned to the student.")).toBeVisible();
  await s.goto(quizUrl);
  await expect(s.getByText("3.5 of 5")).toBeVisible();
  await expect(s.getByText("Say what falling freely means.")).toBeVisible();

  // Questions that were marked stay as they are.
  await t.goto(`${quizUrl}/edit`);
  await t.getByLabel("Worth of question 1").fill("9");
  await t.getByRole("button", { name: "Save changes" }).click();
  await expect(t.getByText(/Work was already marked with this/)).toBeVisible();

  // One more try, when the teacher says so. The comment is there for the next student.
  await t.goto(`${quizUrl}/students/${await idOf("Sol Student", quizUrl)}`);
  await t.getByText("Saved comments").click();
  await expect(
    t.getByRole("button", { name: "Say what falling freely means.", exact: true }),
  ).toBeVisible();
  await t.getByRole("button", { name: "Let Sol answer again" }).click();
  await t.getByRole("button", { name: "Yes, once more" }).click();
  await expect(t.getByText(/took this back to change it/)).toBeVisible();
  await s.goto(quizUrl);
  await expect(s.getByRole("radio", { name: "Gravity" })).toBeChecked();
});

const idOf = async (name: string, quizUrl: string) =>
  (
    await sql<{ id: string }>(
      `select u.id from "user" u join submission s on s."studentId" = u.id where u.name = $1 and s."assignmentId" = $2`,
      [name, quizUrl.split("/").at(-1)],
    )
  )[0]!.id;

test("a grading table, work and posts for later, topics, copies and attendance", async ({
  browser,
}) => {
  const { t, s, url } = await pair(browser);
  const other = await newClass(t, "Chemistry");
  await t.goto(`${url}/assignments/new`);
  await t.getByLabel("Title", { exact: true }).fill("Essay on heat");
  await t.getByRole("button", { name: "Grading table" }).click();
  await t.getByLabel("What row 1 is about").fill("Ideas");
  await t.getByRole("button", { name: "Add a row" }).click();
  await t.getByLabel("What row 2 is about").fill("Spelling");
  await expect(t.getByText("8 points together")).toBeVisible();
  await t.getByLabel("Topic (optional)").fill("Heat");
  await t.getByRole("button", { name: "Choose a later time" }).click();
  const tomorrow = new Date(Date.now() + 30 * 3_600_000).toISOString().slice(0, 10);
  await t.getByLabel("Day", { exact: true }).fill(tomorrow);
  await t.getByRole("button", { name: "Assign then" }).click();
  await expect(t.getByText(/Your class gets this .+8:00/)).toBeVisible();
  const essay = t.url();
  expect((await s.goto(essay))?.status()).toBe(404);

  // The same for a post. Only its writer sees it before.
  await t.goto(url);
  await t.getByLabel("Share something with your class").fill("Bring a thermometer");
  await t.getByRole("button", { name: "Post later" }).click();
  await t.getByLabel("Day", { exact: true }).fill(tomorrow);
  await t.getByRole("button", { name: "Post then" }).click();
  await expect(t.getByRole("heading", { name: "Not posted yet" })).toBeVisible();
  await s.goto(url);
  await expect(s.getByText("Bring a thermometer")).toHaveCount(0);

  // Its time comes.
  const classId = url.split("/").at(-1);
  await sql(
    `update assignment set "publishAt" = now() - interval '1 minute' where "classId" = $1`,
    [classId],
  );
  await sql(`update class_post set "sendAt" = now() - interval '1 minute' where "classId" = $1`, [
    classId,
  ]);
  await tick(t);
  await s.goto(url);
  await expect(s.getByRole("article").getByText("Bring a thermometer")).toBeVisible();
  await expect(s.getByRole("link", { name: /New work: Essay on heat/ })).toBeVisible();
  await s.goto("/notifications");
  await expect(s.getByText("New assignment in Physics: Essay on heat")).toBeVisible();

  // The student sees what counts, and afterwards which level it reached.
  await s.goto(essay);
  await expect(s.getByRole("heading", { name: "Spelling" })).toBeVisible();
  await s.getByLabel("Your answer").fill("Heat moves from warm to cold.");
  await s.getByRole("button", { name: "Turn in" }).click();
  await expect(s.getByRole("button", { name: "Take back to change" })).toBeVisible();
  await t.goto(essay);
  await t.getByRole("link", { name: "Grade 1 student" }).click();
  await t
    .getByRole("group", { name: "Ideas" })
    .getByRole("button", { name: /Very good/ })
    .click();
  await t
    .getByRole("group", { name: "Spelling" })
    .getByRole("button", { name: /Getting there/ })
    .click();
  await expect(t.getByLabel("Grade (out of 8)")).toHaveValue("6");
  await expect(t.getByText(/Kept as a draft/)).toBeVisible();
  await s.reload();
  await expect(s.getByText("(yours)")).toHaveCount(0);
  await t.getByRole("button", { name: "Return", exact: true }).click();
  await expect(t.getByText("Returned to the student.")).toBeVisible();
  await s.reload();
  await expect(s.getByText("(yours)")).toHaveCount(2);

  // Topics, and the same work for the other class.
  await t.goto(`${url}/classwork`);
  await t.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: "Heat" }).click();
  await expect(t.getByRole("link", { name: /Essay on heat/ })).toBeVisible();
  await t.goto(essay);
  await t.getByRole("combobox", { name: "Class" }).selectOption({ label: "Chemistry" });
  await t.getByRole("button", { name: "Copy to this class" }).click();
  await expect(t).toHaveURL(new RegExp(`${other}/assignments/`));
  await expect(t.getByText("Your class does not see this yet.")).toBeVisible();
  // A student cannot copy anything, nor open the attendance.
  await expect(s.getByRole("button", { name: "Copy to this class" })).toHaveCount(0);
  expect((await s.goto(`${url}/attendance`))?.status()).toBe(404);

  await t.goto(`${url}/attendance`);
  await expect(t.getByText("There was no class meeting yet.")).toBeVisible();
  const meeting = "00000000-0000-4000-8000-" + String(Date.now()).slice(-12);
  await sql(
    `insert into meeting (id, code, "hostId", title, kind, status, "timeZone", "updatedAt")
     select $1, $2, "ownerId", 'Physics', 'scheduled', 'scheduled', 'UTC', now() from classroom where id = $3`,
    [meeting, `t${Date.now()}`, classId],
  );
  await sql(`update classroom set "meetingId" = $1 where id = $2`, [meeting, classId]);
  await sql(
    `insert into meeting_visit ("meetingId", "userId", day)
     select $1, "userId", to_char(now(), 'YYYY-MM-DD') from class_member where "classId" = $2`,
    [meeting, classId],
  );
  await sql(
    `insert into meeting_visit ("meetingId", "userId", day)
     select $1, "ownerId", to_char(now() + interval '1 day', 'YYYY-MM-DD') from classroom where id = $2`,
    [meeting, classId],
  );
  await t.reload();
  await expect(t.getByRole("row", { name: /Sol Student/ })).toContainText("1 of 2");
  const file = await t.request.get(`/api/classes/${classId}/attendance`);
  expect(await file.text()).toMatch(/"?Sol Student"?,[^,]+,No,Yes/);
});
