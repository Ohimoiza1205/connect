import { expect, test, type Browser, type Page } from "@playwright/test";
import { finishWelcome, randomIp, signIn, testEmail } from "./helpers";

// Words people write are never lost: going Back, a second window, no connection, signed out.

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail("drafts"));
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

async function assignmentFor(browser: Browser) {
  const [teacher, student] = await Promise.all([
    person(browser, "Tara Teacher"),
    person(browser, "Sam Student"),
  ]);
  await teacher.goto("/classes/new");
  await teacher.getByLabel("Class name").fill("Chemistry");
  await teacher.getByRole("button", { name: "Create class" }).click();
  await expect(teacher.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();
  const classUrl = teacher.url();
  const code = (await teacher.getByTestId("class-code").textContent())!.trim();
  await student.goto(`/classes/join/${code}`);
  await student.getByRole("button", { name: "Join class" }).click();
  await expect(student.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();
  await teacher.goto(`${classUrl}/assignments/new`);
  await teacher.getByLabel("Title", { exact: true }).fill("Lab report");
  await teacher.getByLabel("Points").fill("10");
  await teacher.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(teacher.getByRole("heading", { level: 2, name: "Lab report" })).toBeVisible();
  return { teacher, student, classUrl, url: teacher.url() };
}

const answer = (p: Page) => p.getByLabel("Your answer");
const saved = (p: Page) => expect(p.getByText("Saved", { exact: true })).toBeVisible();

test("an answer survives Back, a second window, no connection and signing out", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const { teacher, student, classUrl, url } = await assignmentFor(browser);

  // Back: the browser shows the page as it was first drawn, the words are still there.
  await student.goto(`${classUrl}/classwork`);
  await student.getByRole("link", { name: "Lab report" }).click();
  await answer(student).fill("It turned blue.");
  await saved(student);
  await student.getByRole("link", { name: "Home", exact: true }).first().click();
  await expect(student).toHaveURL(/home/);
  await student.goBack();
  await expect(answer(student)).toHaveValue("It turned blue.");

  // A second window that has not seen the newest words cannot write over them.
  const second = await student.context().newPage();
  await second.goto(url);
  await expect(answer(second)).toHaveValue("It turned blue.");
  await answer(student).fill("It turned blue, then green.");
  await saved(student);
  await answer(second).fill("It turned red.");
  await expect(
    second.getByText("There is another version of this.", { exact: false }),
  ).toBeVisible();
  await student.reload();
  await expect(answer(student)).toHaveValue("It turned blue, then green.");
  await second.getByRole("button", { name: "Use the other version" }).click();
  await expect(answer(second)).toHaveValue("It turned blue, then green.");
  await second.close();

  // No connection: Turn in says so, the words stay, and they go once the connection is back.
  await student.context().setOffline(true);
  await answer(student).fill("It turned blue, then green. Twice.");
  await student.getByRole("button", { name: "Turn in" }).click();
  await expect(student.getByText(/could not tell if that arrived/)).toBeVisible();
  await expect(answer(student)).toHaveValue("It turned blue, then green. Twice.");
  await student.context().setOffline(false);
  await saved(student);

  // Signed out in the middle: kept in this tab, and back after signing in.
  const cookies = await student.context().cookies();
  await student.context().clearCookies();
  await answer(student).fill("It turned blue, then green. Three times.");
  await expect(student.getByText(/^You are signed out/)).toBeVisible();
  await student.context().addCookies(cookies);
  await student.goto(url);
  await expect(answer(student)).toHaveValue("It turned blue, then green. Three times.");
  await saved(student);
  await student.getByRole("button", { name: "Turn in" }).click();
  await expect(student.getByRole("button", { name: "Take back to change" })).toBeVisible();

  // Feedback is saved even while the grade is not a grade yet.
  await teacher.goto(url);
  await teacher.getByRole("link", { name: /Sam Student/ }).click();
  await expect(teacher.getByText("Three times.", { exact: false })).toBeVisible();
  await teacher.getByLabel("Grade (out of 10)").fill("eleven");
  await teacher.getByLabel("Feedback").fill("Good method.");
  await expect(teacher.getByText(/Enter a number from 0 to 10/)).toBeVisible();
  await expect
    .poll(async () => {
      await teacher.waitForTimeout(500);
      const p = await teacher.context().newPage();
      await p.goto(teacher.url());
      const v = await p.getByLabel("Feedback").inputValue();
      await p.close();
      return v;
    })
    .toBe("Good method.");
});

test("two people planning one meeting, and a meeting that moves", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "one run is enough");
  const host = await person(browser, "Nora Host");
  await host.goto("/meetings/new");
  await host.getByLabel("Title").fill("Budget");
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await host.getByLabel("Date", { exact: true }).fill(soon);
  await host.getByRole("button", { name: /^(Schedule|Save)/ }).click();
  await expect(host).toHaveURL(/\/meetings\/[0-9a-f-]{36}/);
  const page = host.url().split("?")[0]!;
  const box = (p: Page) => p.getByRole("textbox", { name: /^Plan for/ });
  await host.getByRole("button", { name: "Add a plan" }).click();
  await box(host).fill("Money");
  await expect(host.getByText(/^Saved\./)).toBeVisible();

  const second = await host.context().newPage();
  await second.goto(page);
  await second.getByRole("button", { name: "Change" }).click();
  await expect(box(second)).toHaveValue("Money");
  await box(host).fill("Money\nPeople");
  await expect(host.getByText(/^Saved\./)).toBeVisible();
  await box(second).fill("Something else");
  await expect(
    second.getByText("There is another version of this.", { exact: false }),
  ).toBeVisible();
  await second.close();

  // Moving the meeting takes its plan along.
  await host.goto(`${page}/edit`);
  const later = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);
  await host.getByLabel("Date", { exact: true }).fill(later);
  await host.getByRole("button", { name: /^(Schedule|Save)/ }).click();
  await expect(host).toHaveURL(new RegExp(page));
  await expect(host.getByRole("listitem").filter({ hasText: /^2People$/ })).toBeVisible();
});
