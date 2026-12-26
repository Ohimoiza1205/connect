import { expect, type Browser, type Page } from "@playwright/test";
import { finishWelcome, keptLesson, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Phase 18: access control across the app. A stranger (signed in, but not invited, not in the
// class, not in the conversation) and a student get nothing from a teacher's meeting, board,
// class, files, conversation or controls, whichever page or API they try. Each POST carries the
// app's own Origin, so a refusal is the access check, not the cross-site check.

test.describe.configure({ timeout: 240_000 });

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail(label));
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page };
}

const REFUSED = [401, 403, 404];

async function pageRefused(page: Page, path: string, secret: string) {
  const res = await page.goto(path);
  const text = await page.locator("body").innerText();
  expect(
    { path, refused: REFUSED.includes(res?.status() ?? 0) || !text.includes(secret) },
    path,
  ).toEqual({ path, refused: true });
  expect(text, path).not.toContain(secret);
}

async function apiRefused(
  page: Page,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  data?: unknown,
): Promise<void> {
  const origin = new URL(page.url()).origin;
  const res =
    method === "GET"
      ? await page.request.get(path)
      : await page.request.fetch(path, { method, data: data ?? {}, headers: { origin } });
  expect(
    { path, status: REFUSED.includes(res.status()) },
    `${method} ${path} -> ${res.status()}`,
  ).toEqual({
    path,
    status: true,
  });
}

test("strangers and students cannot reach a teacher's things", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "access rules do not depend on the screen");
  const t = await person(browser, "authzteacher", "Tia Teacher");
  const s = await person(browser, "authzstudent", "Sol Student");
  const x = await person(browser, "authzstranger", "Xan Stranger");

  // Teacher: a class with an assignment, a scheduled meeting and a private board.
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Secret Algebra");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Secret Algebra" })).toBeVisible();
  const classPath = new URL(t.page.url()).pathname;
  const classId = classPath.split("/").at(-1)!;
  const code = (await t.page.getByTestId("class-code").textContent())!.trim();
  await t.page.goto(`${classPath}/classwork`);
  await t.page.getByRole("link", { name: "Create assignment" }).click();
  await t.page.getByLabel("Title", { exact: true }).fill("Hidden quiz");
  await t.page.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(t.page.getByRole("heading", { level: 2, name: "Hidden quiz" })).toBeVisible();
  const assignmentPath = new URL(t.page.url()).pathname;
  const assignmentId = assignmentPath.split("/").at(-1)!;

  await t.page.goto("/meetings/new");
  await t.page.getByLabel("Title").fill("Private planning");
  await t.page.getByRole("button", { name: "Schedule meeting" }).click();
  await expect(t.page.getByText("Saved", { exact: true })).toBeVisible();
  const meetingPath = new URL(t.page.url()).pathname;
  const meetingCode = (await t.page.locator("text=/^Code: /").textContent())!.match(
    /[a-z]{3}-[a-z]{4}-[a-z]{3}/,
  )![0];

  await t.page.goto("/boards");
  await t.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(t.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const boardId = new URL(t.page.url()).pathname.split("/").at(-1)!;
  await t.page.getByLabel("Board name").fill("Secret board");
  await t.page.getByLabel("Board name").press("Enter");

  // Student joins the class and messages the teacher with a file.
  await s.page.goto(`/classes/join/${code}`);
  await s.page.getByRole("button", { name: "Join class" }).click();
  await expect(s.page.getByRole("heading", { level: 1, name: "Secret Algebra" })).toBeVisible();
  await s.page.goto("/messages");
  await s.page.getByRole("button", { name: "Message Tia Teacher" }).click();
  await expect(s.page.getByRole("heading", { level: 1, name: "Tia Teacher" })).toBeVisible();
  const convPath = new URL(s.page.url()).pathname;
  const convId = convPath.split("/").at(-1)!;
  await s.page.getByLabel("Message", { exact: true }).fill("Private note to my teacher");
  await s.page.getByLabel("Message", { exact: true }).press("Enter");
  await s.page.locator("input#dm-file").setInputFiles({
    name: "answers.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% answers\n"),
  });
  const fileHref = (await s.page.getByRole("link", { name: /answers\.pdf/ }).getAttribute("href"))!;

  const lesson = await keptLesson(classId);
  const replay = `/api/replays/${lesson.id}`;

  // The stranger: pages.
  await x.page.goto("/home");
  await pageRefused(x.page, classPath, "Secret Algebra");
  await pageRefused(x.page, `${classPath}/classwork`, "Hidden quiz");
  await pageRefused(x.page, assignmentPath, "Hidden quiz");
  await pageRefused(x.page, `${classPath}/grades`, "Sol Student");
  await pageRefused(x.page, meetingPath, "Private planning");
  await pageRefused(x.page, `${meetingPath}/edit`, "Private planning");
  await pageRefused(x.page, `/boards/${boardId}`, "Secret board");
  await pageRefused(x.page, convPath, "Private note to my teacher");
  await pageRefused(x.page, `/lessons/${lesson.id}`, "Secret words");
  await pageRefused(x.page, `${classPath}/lessons`, "Lesson Secret Algebra");

  // The stranger: APIs.
  await x.page.goto("/home");
  await apiRefused(x.page, "GET", fileHref);
  await apiRefused(x.page, "GET", `/api/classes/${classId}/grades`);
  await apiRefused(x.page, "GET", `/api/classes/${classId}/attendance`);
  await apiRefused(x.page, "GET", `/api/classes/${classId}/assignments/${assignmentId}/quiz`);
  await apiRefused(x.page, "GET", `/api/classes/${classId}/lesson`);
  await apiRefused(x.page, "POST", `/api/classes/${classId}/lesson`);
  await apiRefused(x.page, "DELETE", `/api/classes/${classId}/lesson`);
  await apiRefused(x.page, "POST", `/api/classes/${classId}/files`);
  await apiRefused(x.page, "POST", `/api/classes/${classId}/assignments/${assignmentId}/work`);
  await apiRefused(
    x.page,
    "POST",
    `/api/classes/${classId}/assignments/${assignmentId}/attachments`,
  );
  await apiRefused(x.page, "GET", `${replay}/board`);
  await apiRefused(x.page, "GET", `${replay}/voices/${lesson.voiceId}`);
  await apiRefused(x.page, "POST", `${replay}/marks`, { action: "add", atMs: 0, note: "" });
  await apiRefused(x.page, "POST", `${replay}/sound?voice=${lesson.voiceId}&run=0&seq=0`);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/replay`, { action: "start" });
  await apiRefused(x.page, "POST", `/api/messages/${convId}/files`);
  await apiRefused(x.page, "POST", `/api/boards/${boardId}/ticket`);
  await apiRefused(x.page, "POST", `/api/boards/${boardId}/versions`, { label: "mine now" });
  await apiRefused(x.page, "GET", `/api/boards/${boardId}/versions/${boardId}?picture`);
  await apiRefused(x.page, "GET", `/api/boards/${boardId}/picture`);
  await apiRefused(x.page, "GET", `/api/boards/${boardId}/state`);
  await apiRefused(x.page, "GET", `/api/classes/${classId}/assignments/${assignmentId}/work`);
  await apiRefused(x.page, "POST", "/api/calls/hang-up", {
    meeting: meetingPath.split("/").at(-1)!,
  });
  await apiRefused(x.page, "POST", "/api/calls/note", {
    meeting: meetingPath.split("/").at(-1)!,
    text: "let me in",
  });
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/moderate`, { action: "end" });
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/recording`, { action: "start" });
  await apiRefused(x.page, "GET", `/api/meetings/${meetingCode}/lobby`);
  await apiRefused(x.page, "GET", `/api/meetings/${meetingCode}/breakouts`);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/breakouts`, { count: 2 });
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/hand`, { up: true });
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/board/link`);
  await apiRefused(x.page, "DELETE", `/api/meetings/${meetingCode}/room`);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/room`);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/report`, {
    who: "00000000-0000-4000-8000-000000000000",
    reason: "spam",
  });
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/activities`, { do: "read" });
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/practice`, { do: "enter" });
  await apiRefused(x.page, "GET", `/api/meetings/${meetingCode}/missing`);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/connection`, { lost: 3 });
  // Admin sends anyone who is not staff to its own sign-in, and nothing else.
  const calls = await x.page.request.get("/admin/calls/export", { maxRedirects: 0 });
  expect(calls.status()).toBe(307);
  expect(calls.headers().location).toMatch(/\/admin\/sign-in/);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/missing`);
  await apiRefused(x.page, "GET", `/api/meetings/${meetingCode}/notes`);
  await apiRefused(x.page, "POST", `/api/meetings/${meetingCode}/notes`, {
    kind: "note",
    text: "mine now",
  });
  await apiRefused(x.page, "PATCH", "/api/me/todos", {
    id: "00000000-0000-4000-8000-000000000000",
    action: "done",
  });
  // Someone else's device cannot be alerted, and an address inside our network is not taken.
  await apiRefused(x.page, "POST", "/api/me/push/test", {
    endpoint: "https://fcm.googleapis.com/fcm/send/someone-else",
  });
  await apiRefused(x.page, "POST", "/api/me/push", {
    endpoint: "https://localhost:5432/",
    p256dh: "x",
    auth: "x",
  });
  await apiRefused(x.page, "POST", "/api/jobs/tick");
  await apiRefused(x.page, "GET", "/api/calendar/not-a-real-token");

  // The student: in the class, but not a teacher.
  await s.page.goto("/home");
  // Students have their own Grades page (their returned grades only); the class CSV is refused.
  await pageRefused(s.page, `${classPath}/settings`, "Delete class");
  await pageRefused(s.page, `${assignmentPath}/edit`, "Save changes");
  await apiRefused(s.page, "GET", `/api/classes/${classId}/grades`);
  await apiRefused(s.page, "GET", `/api/classes/${classId}/attendance`);
  await apiRefused(s.page, "GET", `/api/classes/${classId}/lesson`);
  await apiRefused(s.page, "POST", `/api/classes/${classId}/lesson`);
  await apiRefused(s.page, "DELETE", `/api/classes/${classId}/lesson`);
  await apiRefused(
    s.page,
    "POST",
    `/api/classes/${classId}/assignments/${assignmentId}/attachments`,
  );
  await apiRefused(s.page, "POST", `/api/meetings/${meetingCode}/moderate`, { action: "end" });
  await pageRefused(s.page, `/boards/${boardId}`, "Secret board");
  await apiRefused(s.page, "GET", `/api/boards/${boardId}/picture`);
  await apiRefused(s.page, "GET", `/api/boards/${boardId}/state`);

  // Someone signed out gets nothing either.
  const anonCtx = await browser.newContext();
  const anon = await anonCtx.newPage();
  await anon.goto("/sign-in");
  for (const path of [classPath, meetingPath, `/boards/${boardId}`, convPath, "/settings"]) {
    await anon.goto(path);
    await expect(anon, path).toHaveURL(/\/sign-in/);
  }
  await apiRefused(anon, "GET", fileHref);
  await apiRefused(anon, "POST", `/api/boards/${boardId}/ticket`);
  await apiRefused(anon, "GET", `/api/boards/${boardId}/picture`);
  await apiRefused(anon, "GET", `/api/boards/${boardId}/state`);
  await apiRefused(anon, "GET", `${replay}/board`);
  await apiRefused(anon, "GET", `${replay}/voices/${lesson.voiceId}`);
  await apiRefused(anon, "POST", `${replay}/done`);
  await apiRefused(anon, "GET", "/api/boards");
  await apiRefused(anon, "GET", "/api/account/export");
  await apiRefused(anon, "GET", "/api/me/next");
  await apiRefused(anon, "POST", "/api/photos", { ids: [] });
  await apiRefused(anon, "POST", "/api/me/photo");
  await apiRefused(anon, "GET", "/api/photos/anything");
  await apiRefused(anon, "POST", "/api/me/busy", { date: "2027-01-04", time: "10:00" });

  await Promise.all([t.ctx.close(), s.ctx.close(), x.ctx.close(), anonCtx.close()]);
});
