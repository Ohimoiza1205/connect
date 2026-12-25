import { expect, type Browser, type Page } from "@playwright/test";
import { finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Work from start to finish (D-064): an assignment that has its worksheet before the class hears
// of it, homework on a whiteboard, a PDF and a photo read and marked on the page, and what the
// student gets back.

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail(label));
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

/** A small, whole PDF with this many pages. */
function pdf(pages: number): Buffer {
  const body: string[] = [];
  const kids = Array.from({ length: pages }, (_, i) => `${4 + i * 2} 0 R`).join(" ");
  body.push("1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj");
  body.push(`2 0 obj<</Type/Pages/Kids[${kids}]/Count ${pages}>>endobj`);
  body.push("3 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj");
  for (let i = 0; i < pages; i++) {
    const text = `BT /F1 24 Tf 72 700 Td (Page ${i + 1}: 3x - 6 = 0) Tj ET`;
    body.push(
      `${4 + i * 2} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${5 + i * 2} 0 R/Resources<</Font<</F1 3 0 R>>>>>>endobj`,
      `${5 + i * 2} 0 obj<</Length ${text.length}>>stream\n${text}\nendstream endobj`,
    );
  }
  let out = "%PDF-1.4\n";
  const at = body.map((o) => {
    const start = out.length;
    out += `${o}\n`;
    return start;
  });
  const start = out.length;
  out += `xref\n0 ${body.length + 1}\n0000000000 65535 f \n`;
  out += at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer<</Size ${body.length + 1}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const surface = (page: Page, piece: string, n = 1) =>
  page.getByRole("region", { name: piece }).locator(`[data-page="${n}"]`);

test("a worksheet, homework and marks go from teacher to student and back", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "the phone has its own test below");
  test.setTimeout(150_000);
  const [t, s] = [
    await person(browser, "gradeteacher", "Tara Teacher"),
    await person(browser, "gradestudent", "Leo Learner"),
  ];
  await t.goto("/classes/new");
  await t.getByLabel("Class name").fill("Algebra");
  await t.getByRole("button", { name: "Create class" }).click();
  await expect(t.getByRole("heading", { level: 1, name: "Algebra" })).toBeVisible();
  const classUrl = t.url();
  const code = (await t.getByTestId("class-code").textContent())!.trim();
  await s.goto(`/classes/join/${code}`);
  await s.getByRole("button", { name: "Join class" }).click();
  await expect(s.getByRole("heading", { level: 1, name: "Algebra" })).toBeVisible();

  // The worksheet and a link are on the assignment before anyone hears of it.
  await t.goto(`${classUrl}/assignments/new`);
  await t.getByLabel("Title", { exact: true }).fill("Equations");
  await t.getByLabel("Points").fill("10");
  await t.getByLabel("File or photo").setInputFiles({
    name: "worksheet.pdf",
    mimeType: "application/pdf",
    buffer: pdf(2),
  });
  await t.getByRole("button", { name: "Link", exact: true }).click();
  await t.getByLabel("Web address").fill("example.org/equations");
  // The address is typed and not added: it is meant all the same. Enter gives nothing out.
  await t.getByLabel("Title", { exact: true }).press("Enter");
  await expect(t).toHaveURL(/\/assignments\/new$/);
  await t.getByRole("button", { name: "Save for later" }).click();
  await expect(t.getByText("Your class does not see this yet.")).toBeVisible();
  const url = t.url();
  await expect(t.getByRole("button", { name: /^worksheet\.pdf/ })).toBeVisible();
  await expect(t.getByRole("link", { name: /example\.org/ })).toBeVisible();
  await expect(t.getByRole("heading", { name: "Student work" })).toHaveCount(0);

  // Nothing of it reaches the student: no page, no list, no search, no news.
  expect((await s.goto(url))?.status()).toBe(404);
  await s.goto(`${classUrl}/classwork`);
  await expect(s.getByText("No assignments yet.")).toBeVisible();
  await s.goto("/notifications");
  await expect(s.getByText(/New assignment/)).toHaveCount(0);

  await t.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t.getByText("Your class does not see this yet.")).toHaveCount(0);
  await s.reload();
  await s.getByRole("link", { name: /New assignment in Algebra: Equations/ }).click();
  await expect(s).toHaveURL(url);

  // The worksheet is read on the page.
  await s.getByRole("button", { name: /^worksheet\.pdf/ }).click();
  await expect(s.getByRole("img", { name: "Page 2 of 2" })).toBeVisible();

  // Homework on a whiteboard, and the way back from it.
  await s.getByRole("button", { name: "Whiteboard" }).click();
  await expect(s).toHaveURL(/\/boards\//);
  await expect(s.locator("canvas.interactive")).toBeVisible({ timeout: 20_000 });
  await expect(s.getByText("All changes saved")).toBeVisible({ timeout: 20_000 });
  const c = (await s.locator("canvas.interactive").boundingBox())!;
  await s.mouse.move(c.x + 300, c.y + 250);
  await s.mouse.down();
  await s.mouse.move(c.x + 500, c.y + 350, { steps: 8 });
  await s.mouse.up();
  await s.waitForTimeout(3000);
  await s.getByRole("link", { name: "Done" }).click();
  await expect(s).toHaveURL(url);
  await s.locator("input#work-file").setInputFiles({
    name: "my-page.pdf",
    mimeType: "application/pdf",
    buffer: pdf(1),
  });
  await expect(s.getByRole("button", { name: /^my-page\.pdf/ })).toBeVisible();
  await s.getByRole("button", { name: "Turn in" }).click();
  await expect(s.getByRole("button", { name: "Take back to change" })).toBeVisible();

  // The teacher reads both on the page and writes on them.
  await t.reload();
  await t.getByRole("link", { name: "Grade 1 student" }).click();
  const page = surface(t, "my-page.pdf");
  await expect(page.getByRole("img", { name: "Page 1 of 1" })).toBeVisible();
  await page.scrollIntoViewIfNeeded();
  await page.click({ position: { x: 200, y: 150 } });
  await t.keyboard.type("Why minus?");
  await t.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Comment 1: Why minus?" })).toBeVisible();
  // What is added to a comment later is a step of its own.
  await page.getByRole("button", { name: "Comment 1: Why minus?" }).click();
  await t.keyboard.press("End");
  await t.keyboard.type(" Look again");
  await t.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /Look again/ })).toBeVisible();
  await t
    .getByRole("group", { name: "Write on my-page.pdf" })
    .getByRole("button", { name: "Undo" })
    .click();
  await expect(page.getByRole("button", { name: "Comment 1: Why minus?" })).toBeVisible();
  // A comment nobody wrote anything in leaves nothing behind.
  await page.click({ position: { x: 300, y: 250 } });
  await t.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Comment/ })).toHaveCount(1);
  const tools = t.getByRole("group", { name: "Write on my-page.pdf" });
  await tools.getByRole("button", { name: "Tick" }).click();
  await page.click({ position: { x: 320, y: 120 } });
  await expect(page.getByRole("img", { name: "Tick" })).toHaveCount(1);
  await page.click({ position: { x: 100, y: 300 } });
  await expect(page.getByRole("img", { name: "Tick" })).toHaveCount(2);
  await tools.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("img", { name: "Tick" })).toHaveCount(1);
  await tools.getByRole("button", { name: "Pen" }).click();
  const b = (await page.boundingBox())!;
  await t.mouse.move(b.x + 80, b.y + 200);
  await t.mouse.down();
  await t.mouse.move(b.x + 260, b.y + 205, { steps: 10 });
  await t.mouse.up();
  await expect(page.locator("svg g path")).toHaveCount(1);
  // The whiteboard is there as a picture, and can be written on too.
  await tools.getByRole("button", { name: "Comment" }).click();
  const board = surface(t, "Equations (Leo Learner)");
  await expect(board.getByRole("img", { name: /Equations/ })).toBeVisible();
  await board.click({ position: { x: 100, y: 100 } });
  await t.keyboard.type("Nice sketch");
  await t.keyboard.press("Enter");

  // It is all still there after a reload, and the student has none of it.
  await expect(t.getByText("Saved", { exact: true }).first()).toBeVisible();
  await t.waitForTimeout(1200);
  await t.reload();
  await expect(page.getByRole("button", { name: "Comment 1: Why minus?" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Tick" })).toHaveCount(1);
  await s.reload();
  expect(await s.content()).not.toContain("Why minus?");

  // The last word is written and returned in one go.
  await page.click({ position: { x: 150, y: 400 } });
  await t.keyboard.type("Check this step");
  await t.getByLabel("Grade (out of 10)").fill("8");
  await t.getByRole("button", { name: "Return", exact: true }).click();
  await expect(t.getByText("Returned to the student.")).toBeVisible();

  await s.goto("/notifications");
  await expect(s.getByText("Grade: 8/10. 3 comments on your work")).toBeVisible();
  await s.goto(url);
  await expect(s.getByText("3 comments on your work")).toBeVisible();
  const mine = surface(s, "my-page.pdf");
  await expect(mine.getByRole("button", { name: "Comment 2: Check this step" })).toBeVisible();
  await expect(mine.getByRole("img", { name: "Tick" })).toHaveCount(1);
  await expect(surface(s, "Equations (Leo Learner)").getByRole("button")).toHaveCount(1);
  // The student reads: there is nothing to write with.
  await expect(s.getByRole("group", { name: /^Write on/ })).toHaveCount(0);

  // What the teacher adds later is the teacher's until it is returned again.
  await page.click({ position: { x: 250, y: 450 } });
  await t.keyboard.type("Only for me");
  await t.keyboard.press("Enter");
  await t.waitForTimeout(1500);
  await s.reload();
  expect(await s.content()).not.toContain("Only for me");

  // Everything is graded.
  await t.goto(url);
  await t.getByRole("link", { name: "See the grades" }).click();
  await expect(t.getByRole("heading", { name: "Gradebook" })).toBeVisible();
  for (const p of [t, s]) await p.context().close();
});

test("on a phone a tap leaves a comment, and only the right people reach the marks", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "phone", "the computer has its own test above");
  test.setTimeout(120_000);
  const [t, s, other] = [
    await person(browser, "phoneteacher", "Tara Teacher"),
    await person(browser, "phonestudent", "Leo Learner"),
    await person(browser, "phoneother", "Olu Other"),
  ];
  await t.goto("/classes/new");
  await t.getByLabel("Class name").fill("Algebra");
  await t.getByRole("button", { name: "Create class" }).click();
  await expect(t.getByRole("heading", { level: 1, name: "Algebra" })).toBeVisible();
  const classUrl = t.url();
  const code = (await t.getByTestId("class-code").textContent())!.trim();
  for (const p of [s, other]) {
    await p.goto(`/classes/join/${code}`);
    await p.getByRole("button", { name: "Join class" }).click();
    await expect(p.getByRole("heading", { level: 1, name: "Algebra" })).toBeVisible();
  }
  await t.goto(`${classUrl}/assignments/new`);
  await t.getByLabel("Title", { exact: true }).fill("Equations");
  await t.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t).toHaveURL(/\/assignments\/(?!new)/);
  const url = t.url();
  await s.goto(url);
  await s.locator("input#work-file").setInputFiles({
    name: "my-page.pdf",
    mimeType: "application/pdf",
    buffer: pdf(1),
  });
  await expect(s.getByRole("button", { name: /^my-page\.pdf/ })).toBeVisible();
  await s.getByRole("button", { name: "Turn in" }).click();
  await expect(s.getByRole("button", { name: "Take back to change" })).toBeVisible();

  await t.reload();
  await t.getByRole("link", { name: "Grade 1 student" }).click();
  const page = surface(t, "my-page.pdf");
  await expect(page.getByRole("img", { name: "Page 1 of 1" })).toBeVisible();
  const before = (await page.boundingBox())!.y;
  const sent = t.waitForRequest((r) => r.method() === "PATCH" && r.url().includes("/marks/"));
  await page.tap({ position: { x: 120, y: 100 } });
  // The box that opens is ready to be typed in, and the page stays where it was.
  await t.keyboard.type("Lovely");
  const marks = (await sent).url();
  expect(Math.abs((await page.boundingBox())!.y - before)).toBeLessThan(2);
  await t.getByRole("button", { name: "Done", exact: true }).tap();
  await expect(page.getByRole("button", { name: "Comment 1: Lovely" })).toBeVisible();
  await t.waitForTimeout(1500);

  // Nobody but the class's teachers can ask for the marks or write any.
  const nothing = {
    data: { marks: [], stamp: "" },
    headers: { origin: new URL(marks).origin },
  };
  for (const p of [s, other]) {
    expect((await p.request.get(marks)).status()).toBe(404);
    expect((await p.request.patch(marks, nothing)).status()).toBe(404);
  }
  expect((await t.request.get(marks)).status()).toBe(200);
  // A classmate does not get the work itself either.
  const file = await t.evaluate(
    () =>
      performance.getEntriesByType("resource").find((e) => e.name.includes("/api/files/"))!.name,
  );
  expect((await other.request.get(file)).status()).toBe(404);

  // Taken back while the teacher is writing: the page is the student's again.
  await s.getByRole("button", { name: "Take back to change" }).click();
  await expect(s.getByRole("button", { name: "Turn in" })).toBeVisible();
  expect((await t.request.get(marks)).status()).not.toBe(200);
  await page.tap({ position: { x: 200, y: 200 } });
  await t.keyboard.type("Too late");
  await expect(t.getByText(/took .* back|taken back/i).first()).toBeVisible({ timeout: 10_000 });
  for (const p of [t, s, other]) await p.context().close();
});
