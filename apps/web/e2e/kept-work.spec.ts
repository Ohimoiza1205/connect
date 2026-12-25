import { randomUUID } from "node:crypto";
import { expect, type Browser } from "@playwright/test";
import { finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// Nothing people made disappears without a word (D-068).

test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "the same on every screen");
});

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(label);
  await signIn(page, email);
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  const [{ id }] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [email]);
  return { page, id, email };
}

/** A class with a second teacher and one student. */
async function classWith(owner: string, second: string | null, student: string) {
  const id = randomUUID();
  await sql(
    `INSERT INTO classroom (id, name, code, "ownerId", "updatedAt") VALUES ($1, 'Biology', $2, $3, now())`,
    [id, randomUUID().slice(0, 10), owner],
  );
  for (const [userId, role] of [
    [owner, "owner"],
    [second, "coteacher"],
    [student, "student"],
  ])
    if (userId)
      await sql(
        `INSERT INTO class_member (id, "classId", "userId", role, state) VALUES ($1, $2, $3, $4, 'active')`,
        [randomUUID(), id, userId, role],
      );
  return id;
}

/** An assignment by this teacher, with a file and a whiteboard on it, and a graded answer. */
async function gradedWork(classId: string, author: string, student: string) {
  const [a, file, board] = [randomUUID(), randomUUID(), randomUUID()];
  await sql(
    `INSERT INTO assignment (id, "classId", "authorId", title, points, "updatedAt") VALUES ($1, $2, $3, 'Leaves', 10, now())`,
    [a, classId, author],
  );
  await sql(
    `INSERT INTO stored_file (id, "ownerId", name, mime, "sizeBytes", sha256) VALUES ($1, $2, 'leaf.pdf', 'application/pdf', 1, 'x')`,
    [file, author],
  );
  await sql(
    `INSERT INTO board (id, "ownerId", title, "updatedAt") VALUES ($1, $2, 'Leaf', now())`,
    [board, author],
  );
  await sql(
    `INSERT INTO assignment_attachment (id, "assignmentId", kind, title, "fileId") VALUES ($1, $2, 'file', 'leaf.pdf', $3)`,
    [randomUUID(), a, file],
  );
  await sql(
    `INSERT INTO class_material (id, "classId", "authorId", title, kind, "boardId") VALUES ($1, $2, $3, 'Leaf', 'board', $4)`,
    [randomUUID(), classId, author, board],
  );
  await sql(
    `INSERT INTO submission (id, "assignmentId", "studentId", state, text, "turnedInAt", grade, "returnedGrade", "returnedAt", "updatedAt")
     VALUES ($1, $2, $3, 'returned', 'Green', now(), 9, 9, now(), now())`,
    [randomUUID(), a, student],
  );
  return a;
}

const counts = async (classIds: string[]) =>
  (
    await sql(
      `SELECT (SELECT count(*)::int FROM assignment WHERE "classId" = ANY($1)) AS assignments,
              (SELECT count(*)::int FROM submission s JOIN assignment a ON a.id = s."assignmentId" WHERE a."classId" = ANY($1) AND s."returnedGrade" = 9) AS grades,
              (SELECT count(*)::int FROM assignment_attachment t JOIN stored_file f ON f.id = t."fileId" JOIN assignment a ON a.id = t."assignmentId" WHERE a."classId" = ANY($1)) AS files,
              (SELECT count(*)::int FROM class_material m JOIN board b ON b.id = m."boardId" WHERE m."classId" = ANY($1)) AS boards`,
      [classIds],
    )
  )[0];

test("a class keeps its work and grades when one of its teachers deletes their account", async ({
  browser,
  request,
}) => {
  test.skip(!process.env.JOBS_SECRET, "needs JOBS_SECRET");
  test.setTimeout(90_000);
  const [owner, second, student] = await Promise.all([
    person(browser, "keepowner", "Olga Owner"),
    person(browser, "keepsecond", "Cora Coteacher"),
    person(browser, "keepstudent", "Sam Student"),
  ]);
  // A second teacher there now, one who left long ago, and the owner of a class with a second one.
  const classes = [
    await classWith(owner.id, second.id, student.id),
    await classWith(owner.id, null, student.id),
    await classWith(second.id, owner.id, student.id),
  ];
  for (const c of classes) await gradedWork(c, second.id, student.id);
  // An announcement that a student answered, one that nobody did, and an old version of a drawing.
  const [answered, silent] = [randomUUID(), randomUUID()];
  for (const [id, body] of [
    [answered, "Bring a leaf"],
    [silent, "Hello"],
  ])
    await sql(`INSERT INTO class_post (id, "classId", "authorId", body) VALUES ($1, $2, $3, $4)`, [
      id,
      classes[0],
      second.id,
      body,
    ]);
  await sql(
    `INSERT INTO class_comment (id, "postId", "authorId", body) VALUES ($1, $2, $3, 'I have one')`,
    [randomUUID(), answered, student.id],
  );
  await sql(
    `INSERT INTO board_version (id, "boardId", kind, state, "sizeBytes")
     SELECT gen_random_uuid()::text, id, 'auto', '\\x00', 1 FROM board WHERE "ownerId" = $1`,
    [second.id],
  );
  const all = { assignments: 3, grades: 3, files: 3, boards: 3 };
  expect(await counts(classes)).toEqual(all);

  await sql(`UPDATE "user" SET "deletionRequestedAt" = now() - interval '31 days' WHERE id = $1`, [
    second.id,
  ]);
  const tick = await request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
  });
  expect(tick.status()).toBe(200);
  expect(await sql(`SELECT id FROM "user" WHERE id = $1`, [second.id])).toHaveLength(0);
  expect(await counts(classes)).toEqual(all);

  // Older versions were the teacher's own.
  expect(
    await sql(
      `SELECT v.id FROM board_version v JOIN class_material m ON m."boardId" = v."boardId" WHERE m."classId" = ANY($1)`,
      [classes],
    ),
  ).toHaveLength(0);
  await student.page.goto(`/classes/${classes[0]}`);
  await expect(student.page.getByText("I have one")).toBeVisible();
  await expect(student.page.getByText(/wrote this has left Connect/)).toHaveCount(1);
  await expect(student.page.getByText("Bring a leaf")).toHaveCount(0);

  // And the student still finds their grade.
  await student.page.goto(`/classes/${classes[0]}/classwork`);
  await student.page.getByRole("link", { name: /Leaves/ }).click();
  await expect(student.page.getByText("out of 10")).toBeVisible();
});

test("before a class goes, its teacher and its students are told", async ({ browser }) => {
  test.setTimeout(90_000);
  const [owner, second, student] = await Promise.all([
    person(browser, "goowner", "Gina Going"),
    person(browser, "gosecond", "Cora Coteacher"),
    person(browser, "gostudent", "Sam Student"),
  ]);
  const alone = await classWith(owner.id, null, student.id);
  const kept = await classWith(owner.id, second.id, student.id);
  await sql(`UPDATE classroom SET name = 'Chemistry' WHERE id = $1`, [kept]);
  await owner.page.goto("/settings/privacy");
  await expect(owner.page.getByText("Biology, 1 student")).toBeVisible();
  await expect(owner.page.getByText("Chemistry passes to Cora Coteacher.")).toBeVisible();
  await owner.page.getByRole("link", { name: "Add a teacher to Biology" }).click();
  await expect(owner.page).toHaveURL(new RegExp(`/classes/${alone}/people$`));

  await student.page.goto(`/classes/${alone}`);
  await expect(student.page.getByText(/will be deleted on/)).toHaveCount(0);
  await owner.page.goto("/settings/privacy");
  await owner.page.getByRole("button", { name: "Delete my account" }).click();
  await owner.page.getByLabel('Type "delete" to confirm').fill("delete");
  await owner.page.getByRole("button", { name: "Delete my account" }).click();
  await expect(owner.page).toHaveURL(/\/goodbye$/);
  await student.page.goto("/notifications");
  await expect(
    student.page.getByRole("link", { name: /Biology will be deleted on/ }),
  ).toBeVisible();
  await expect(student.page.getByText(/Chemistry will be deleted/)).toHaveCount(0);
  await student.page.goto(`/classes/${alone}`);
  await expect(student.page.getByText(/This class .* will be deleted on/)).toBeVisible();
  await student.page.goto(`/classes/${kept}`);
  await expect(student.page.getByText(/will be deleted on/)).toHaveCount(0);

  // The teacher stays after all, and the news is taken back.
  await signIn(owner.page, owner.email);
  await owner.page.getByRole("button", { name: "Keep my account" }).first().click();
  await expect(owner.page.getByRole("button", { name: "Keep my account" })).toHaveCount(0);
  await student.page.goto("/notifications");
  await expect(student.page.getByText(/will be deleted on/)).toHaveCount(0);
});

test("a class that loses its last other teacher while its owner is going hears it", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [owner, second, student] = await Promise.all([
    person(browser, "goowner", "Olga Owner"),
    person(browser, "gosecond", "Cora Coteacher"),
    person(browser, "gostudent", "Sam Student"),
  ]);
  const c = await classWith(owner.id, second.id, student.id);
  await sql(`UPDATE "user" SET "deletionRequestedAt" = now() WHERE id = $1`, [owner.id]);
  const news = async () =>
    (
      await sql(
        `SELECT id FROM notification WHERE "userId" = $1 AND title LIKE '%be deleted on%'`,
        [student.id],
      )
    ).length;

  // The co-teacher asks as well, twice over: the class hears it once.
  for (let i = 0; i < 2; i++) {
    await second.page.goto("/settings/privacy");
    await second.page.getByRole("button", { name: "Delete my account" }).click();
    await second.page.getByLabel('Type "delete" to confirm').fill("delete");
    await second.page.getByRole("button", { name: "Delete my account" }).click();
    await expect(second.page).toHaveURL(/\/goodbye$/);
    expect(
      await second.page.evaluate(() => sessionStorage.getItem("connect.draft:left")),
    ).toBeNull();
    expect(await news()).toBe(1);
    await signIn(second.page, second.email);
    await second.page.getByRole("button", { name: "Keep my account" }).first().click();
    await expect(second.page.getByRole("button", { name: "Keep my account" })).toHaveCount(0);
    // They stay, so they can take it over.
    expect(await news()).toBe(0);
    await second.page.evaluate(() => sessionStorage.setItem("connect.draft:left", "words"));
  }
  // Leaving the class has the same end.
  await second.page.goto(`/classes/${c}/people`);
  await second.page.getByRole("button", { name: "Leave this class" }).click();
  await second.page
    .getByRole("dialog")
    .getByRole("button", { name: /^Leave/ })
    .click();
  await expect.poll(news).toBe(1);
});

test("two teachers cannot replace each other's grade without seeing it", async ({ browser }) => {
  test.setTimeout(90_000);
  const [ada, ben, student] = await Promise.all([
    person(browser, "gradeada", "Ada First"),
    person(browser, "gradeben", "Ben Second"),
    person(browser, "gradesam", "Sam Student"),
  ]);
  const c = await classWith(ada.id, ben.id, student.id);
  const a = randomUUID();
  await sql(
    `INSERT INTO assignment (id, "classId", "authorId", title, points, "updatedAt") VALUES ($1, $2, $3, 'Roots', 10, now())`,
    [a, c, ada.id],
  );
  await sql(
    `INSERT INTO submission (id, "assignmentId", "studentId", state, text, "turnedInAt", "updatedAt") VALUES ($1, $2, $3, 'turned_in', 'Down', now(), now())`,
    [randomUUID(), a, student.id],
  );
  const url = `/classes/${c}/assignments/${a}/students/${student.id}`;
  // Both have the page open, with nothing on it yet.
  await Promise.all([ada, ben].map((t) => t.page.goto(url, { waitUntil: "networkidle" })));
  await ada.page.getByRole("textbox", { name: /^Grade/ }).fill("8");
  await ada.page.getByLabel("Feedback").fill("Good drawing");
  await ada.page.getByRole("button", { name: "Return", exact: true }).click();
  await expect(ada.page.getByText(/^Returned .* with 8/)).toBeVisible();

  await ben.page.getByRole("textbox", { name: /^Grade/ }).fill("6");
  await ben.page.getByRole("button", { name: "Return", exact: true }).click();
  await expect(ben.page.getByText(/There are two versions of this/)).toBeVisible();
  await expect(ben.page.getByText(/Grade 8\. Good drawing/)).toBeVisible();
  const [kept] = await sql(`SELECT "returnedGrade" FROM submission WHERE "assignmentId" = $1`, [a]);
  expect(kept).toEqual({ returnedGrade: 8 });

  // Now that Ben knows, his can stand, and Ada's stays readable for both.
  await ben.page
    .getByRole("button", { name: /mine|Keep/i })
    .first()
    .click();
  await expect(ben.page.getByText(/Kept as a draft/)).toBeVisible();
  await ben.page.getByRole("button", { name: "Return", exact: true }).click();
  await expect(ben.page.getByText(/^Returned .* with 6/)).toBeVisible();
  await ada.page.reload();
  await expect(ada.page.getByText(/with 6.* by Ben Second/)).toBeVisible();
  await ada.page.getByText("Earlier grades").click();
  await expect(ada.page.getByText(/8.*by Ada First/)).toBeVisible();
  await expect(ada.page.getByText("Good drawing")).toBeVisible();
  // Words that were meant for someone else can be taken out of it.
  await ada.page.getByRole("button", { name: "Delete these words" }).click();
  await expect(ada.page.getByText("Good drawing")).toHaveCount(0);
  await expect(ada.page.getByText(/8.*by Ada First/)).toBeVisible();
  await student.page.goto(`/classes/${c}/assignments/${a}`);
  await expect(student.page.getByText("Earlier grades")).toHaveCount(0);
});
