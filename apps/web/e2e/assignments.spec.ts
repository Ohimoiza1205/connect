import { expect, test, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// Assignments (Phase 12): create with attachments, hand in, unsubmit, grade, return,
// private comments, the gradebook with CSV export, closed late work and access rules.

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail(label));
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page };
}

function tab(page: Page, name: string) {
  return page.getByRole("navigation", { name: "Class" }).getByRole("link", { name, exact: true });
}

async function classWithStudents(browser: Browser, names: string[]) {
  const t = await person(browser, "asgteacher", "Tara Teacher");
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Chemistry");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();
  const classUrl = t.page.url();
  const code = (await t.page.getByTestId("class-code").textContent())!.trim();
  const students = [];
  for (const name of names) {
    const s = await person(browser, "asgstudent", name);
    await s.page.goto(`/classes/join/${code}`);
    await s.page.getByRole("button", { name: "Join class" }).click();
    await expect(s.page.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();
    students.push(s);
  }
  return { t, classUrl, students };
}

/** Lets the time run out: nobody can give out work that is due already. */
async function passDueTime(url: string) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  await client.query(`update assignment set "dueAt" = '2020-01-06' where id = $1`, [
    new URL(url).pathname.split("/").at(-1),
  ]);
  await client.end();
}

async function createAssignment(
  page: Page,
  classUrl: string,
  opts: { title: string; points?: string; dueDate?: string; allowLate?: boolean },
) {
  await page.goto(`${classUrl}/classwork`);
  await page.getByRole("link", { name: "Create assignment" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Create assignment" })).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill(opts.title);
  if (opts.points !== undefined) await page.getByLabel("Points").fill(opts.points);
  if (opts.dueDate) await page.getByLabel("Date").fill(opts.dueDate);
  if (opts.allowLate === false) await page.getByLabel(/Accept work after the due time/).uncheck();
  await page.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: opts.title })).toBeVisible();
  return page.url();
}

test("students hand in work and teachers grade and return it", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name === "phone", "one run is enough; the phone layout is below");
  test.setTimeout(180_000);
  const { t, classUrl, students } = await classWithStudents(browser, [
    "Sam Student",
    "Uma Student",
  ]);
  const [s, u] = students as [
    Awaited<ReturnType<typeof person>>,
    Awaited<ReturnType<typeof person>>,
  ];

  // The teacher creates an assignment and attaches a link.
  const aUrl = await createAssignment(t.page, classUrl, { title: "Lab report", points: "10" });
  await t.page.getByText("Attach to this assignment").click();
  await t.page.getByRole("radio", { name: "Link" }).check();
  await t.page.getByLabel("Web address").fill("example.org/lab-sheet");
  await t.page.getByLabel("Title (optional)").fill("Lab sheet");
  await t.page.getByRole("button", { name: "Add link" }).click();
  await expect(t.page.getByRole("link", { name: /Lab sheet/ })).toBeVisible();
  await expect(t.page.getByText("0 of 2 turned in.")).toBeVisible();

  // Students cannot create assignments or open the teacher pages.
  expect((await u.page.goto(`${classUrl}/assignments/new`))?.status()).toBe(404);

  // Sam adds a link and an answer, then turns it in.
  await s.page.goto(`${classUrl}/classwork`);
  await expect(s.page.getByText("Assigned", { exact: true })).toBeVisible();
  await s.page.getByRole("link", { name: "Lab report" }).click();
  await expect(s.page.getByRole("link", { name: /Lab sheet/ })).toBeVisible();
  await expect(s.page.getByRole("button", { name: "Remove Lab sheet" })).toHaveCount(0);
  await s.page.getByRole("button", { name: "Link", exact: true }).click();
  await s.page.getByLabel("Web address").fill("example.org/my-lab");
  await s.page.getByRole("button", { name: "Add link" }).click();
  await expect(s.page.getByRole("link", { name: /example\.org/ })).toBeVisible();
  await s.page.getByLabel("Your answer").fill("The solution turned blue.");
  await expect(s.page.getByText("Saved", { exact: true })).toBeVisible();
  await s.page.reload();
  await expect(s.page.getByLabel("Your answer")).toHaveValue("The solution turned blue.");

  // Until it is turned in, the teacher sees nothing of it.
  const samRow = t.page.getByRole("link", { name: /Sam Student/ });
  await samRow.click();
  await expect(t.page.getByText(/You see Sam.s work when it is turned in/)).toBeVisible();
  await expect(t.page.getByText("The solution turned blue.")).toHaveCount(0);
  await expect(t.page.getByText("example.org")).toHaveCount(0);
  await t.page.goto(aUrl);

  await s.page.getByRole("button", { name: "Turn in" }).click();
  await expect(s.page.getByRole("button", { name: "Take back to change" })).toBeVisible();
  await expect(s.page.getByText(/^Turned in .*\.$/)).toBeVisible();
  await expect(s.page.getByText("The solution turned blue.")).toBeVisible();
  await expect(s.page.getByLabel("Your answer")).toHaveCount(0);

  // Uma cannot open Sam's work.
  await t.page.reload();
  await expect(t.page.getByText("1 of 2 turned in.")).toBeVisible();
  const samHref = (await samRow.getAttribute("href"))!;
  expect((await u.page.goto(samHref))?.status()).toBe(404);

  // The teacher grades: out-of-range first, then a draft, then returns it.
  await samRow.click();
  await expect(t.page.getByText("The solution turned blue.")).toBeVisible();
  await t.page.getByLabel("Grade (out of 10)").fill("11");
  await expect(t.page.getByText(/Enter a number from 0 to 10/)).toBeVisible();
  await t.page.getByLabel("Grade (out of 10)").fill("8.5");
  // Enter moves on to the feedback; it never returns the work by accident.
  await t.page.getByLabel("Grade (out of 10)").press("Enter");
  await expect(t.page.getByLabel("Feedback")).toBeFocused();
  await t.page.getByLabel("Feedback").fill("Good method, check units.");
  await expect(t.page.getByText(/Kept as a draft\. Sam sees it when you return it/)).toBeVisible();

  // A draft grade is not shown to the student.
  await s.page.goto(`${classUrl}/grades`);
  await expect(s.page.getByRole("link", { name: /Lab report.*10 points/ })).toBeVisible();
  await expect(s.page.getByText("8.5")).toHaveCount(0);

  await t.page.getByRole("button", { name: "Return", exact: true }).click();
  await expect(t.page.getByText("Returned to the student.")).toBeVisible();
  await s.page.reload();
  await expect(s.page.getByRole("link", { name: /Lab report.*8.5 \/ 10/ })).toBeVisible();
  await s.page.goto(aUrl);
  await expect(s.page.getByText("Good method, check units.")).toBeVisible();
  await expect(s.page.getByText("Returned", { exact: true })).toBeVisible();

  // Private comments go between the student and the teachers only.
  await s.page.getByLabel("Add a private comment").fill("Which units do you mean?");
  await s.page.getByRole("button", { name: "Send" }).click();
  await expect(s.page.getByText("Comment sent.")).toBeVisible();
  await t.page.reload();
  await expect(t.page.getByText("Which units do you mean?")).toBeVisible();
  await u.page.goto(aUrl);
  await expect(u.page.getByText("Which units do you mean?")).toHaveCount(0);

  // Uma hands in a file. Teachers can open it; other students cannot.
  await u.page.locator("input#work-file").setInputFiles({
    name: "uma-lab.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% uma\n"),
  });
  // This one is broken inside, so it is offered as a file instead of being shown.
  await u.page.getByRole("button", { name: /^uma-lab\.pdf/ }).click();
  const openIt = u.page.getByRole("link", { name: "Open it" });
  await expect(openIt).toBeVisible();
  const workFile = (await openIt.getAttribute("href"))!;
  expect((await t.page.request.get(workFile)).status()).toBe(404);
  await u.page.getByRole("button", { name: "Turn in" }).click();
  await expect(u.page.getByRole("button", { name: "Take back to change" })).toBeVisible();
  expect((await t.page.request.get(workFile)).status()).toBe(200);
  expect((await s.page.request.get(workFile)).status()).toBe(404);

  // Gradebook and CSV export.
  await tab(t.page, "Grades").click();
  await expect(t.page.getByRole("heading", { name: "Gradebook" })).toBeVisible();
  await expect(t.page.getByRole("link", { name: /8\.5.*Sam Student.*Lab report/ })).toBeVisible();
  const csvRes = await t.page.request.get(
    `${new URL(classUrl).pathname.replace("/classes", "/api/classes")}/grades`,
  );
  expect(csvRes.status()).toBe(200);
  expect(csvRes.headers()["content-type"]).toContain("text/csv");
  const body = await csvRes.text();
  expect(body).toContain("Lab report (out of 10)");
  expect(body).toMatch(/Sam Student,[^,]+,8\.5/);
  expect(
    (
      await u.page.request.get(
        `${new URL(classUrl).pathname.replace("/classes", "/api/classes")}/grades`,
      )
    ).status(),
  ).toBe(404);

  // Work that is past due with late work turned off cannot be handed in.
  await createAssignment(t.page, classUrl, {
    title: "Closed quiz",
    points: "5",
    dueDate: "2090-01-06",
    allowLate: false,
  });
  await passDueTime(t.page.url());
  await u.page.goto(`${classUrl}/classwork`);
  await expect(u.page.getByText("Missing", { exact: true })).toBeVisible();
  await u.page.getByRole("link", { name: "Closed quiz" }).click();
  await expect(u.page.getByRole("button", { name: /^Mark as done/ })).toBeDisabled();
  await expect(u.page.getByText(/does not take late work/)).toBeVisible();

  // The teacher reminds everyone whose work is missing, once a day.
  await t.page.reload();
  await t.page.getByRole("button", { name: "Remind them" }).click();
  await expect(t.page.getByText("Reminded 2 students.")).toBeVisible();
  // A second press within a blink counts as a double click and is ignored.
  await t.page.waitForTimeout(800);
  await t.page.getByRole("button", { name: "Remind them" }).click();
  await expect(t.page.getByText(/They were reminded in the last day/)).toBeVisible();
  await u.page.goto("/notifications");
  await expect(u.page.getByText("Tara Teacher is waiting for Closed quiz")).toBeVisible();

  // The gradebook can show only the students whose work is missing.
  await t.page.goto(`${classUrl}/grades`);
  await t.page.getByRole("button", { name: /^To grade/ }).click();
  await expect(t.page.getByRole("rowheader", { name: "Uma Student" })).toBeVisible();
  await expect(t.page.getByRole("rowheader", { name: "Sam Student" })).toHaveCount(0);

  for (const p of [t, s, u]) await p.ctx.close();
});

test("assignments work on a phone and pass accessibility checks", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone layout only");
  test.setTimeout(90_000);
  const { t, classUrl, students } = await classWithStudents(browser, ["Pia Phone"]);
  const s = students[0]!;
  const aUrl = await createAssignment(t.page, classUrl, { title: "Reading", points: "" });
  await s.page.goto(aUrl);
  await expect(s.page.getByRole("heading", { name: "Your work", exact: true })).toBeVisible();
  await s.page.getByRole("button", { name: /^Mark as done/ }).click();
  await expect(s.page.getByRole("button", { name: "Take back to change" })).toBeVisible();
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const page of [s.page, t.page]) {
    await page.goto(aUrl);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  }
  await t.page.goto(`${classUrl}/grades`);
  expect((await new AxeBuilder({ page: t.page }).analyze()).violations).toEqual([]);
  for (const p of [t, s]) await p.ctx.close();
});
