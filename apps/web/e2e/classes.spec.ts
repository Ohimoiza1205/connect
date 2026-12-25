import { randomUUID } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import {
  databaseUrl,
  finishWelcome,
  latestEmail,
  randomIp,
  signIn,
  testEmail,
  removeFromClass,
} from "./helpers";
import { test } from "./test";

// Classrooms (Phase 11): create, join by code and link, approval, email invites, stream,
// classwork with safe uploads, roles, removal, archive and the class meeting.

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(label);
  await signIn(page, email);
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page, email };
}

/** A class tab (the Account menu also has a Settings link). */
function tab(page: Page, name: string) {
  return page.getByRole("navigation", { name: "Class" }).getByRole("link", { name, exact: true });
}

async function upload(page: Page, name: string, mimeType: string, buffer: Buffer) {
  await page.getByRole("radio", { name: "File" }).check();
  await page.locator("input#file").setInputFiles({ name, mimeType, buffer });
  await page.getByRole("button", { name: "Upload" }).click();
}

test("a teacher runs a class and students join, read, comment and download", async ({
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name === "phone",
    "one run is enough; the phone layout is checked below",
  );
  test.setTimeout(150_000);
  const t = await person(browser, "teacher", "Tara Teacher");
  await t.page.getByRole("link", { name: "Classes" }).click();
  await t.page.getByRole("link", { name: "Create class" }).click();
  await t.page.getByLabel("Class name").fill("Biology 101");
  await t.page.getByLabel("Section (optional)").fill("Period 2");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Biology 101" })).toBeVisible();
  const classUrl = t.page.url();
  const code = (await t.page.getByTestId("class-code").textContent())!.trim();
  expect(code).toMatch(/^[a-z2-9]{7}$/);

  // A student joins with the code.
  const s = await person(browser, "student", "Sam Student");
  await s.page.goto("/classes");
  await s.page.getByLabel("Class code").fill(code.toUpperCase());
  await s.page.getByRole("button", { name: "Join class" }).click();
  await expect(s.page.getByRole("heading", { level: 1, name: "Biology 101" })).toBeVisible();
  await expect(tab(s.page, "Settings")).toHaveCount(0);
  await expect(s.page.getByTestId("class-code")).toHaveCount(0);

  // Wrong codes are refused politely.
  await s.page.goto("/classes");
  await s.page.getByRole("button", { name: "Join with a code" }).click();
  await s.page.getByLabel("Class code").fill("zzzzzzz");
  await s.page.getByRole("button", { name: "Join class" }).click();
  await expect(s.page.getByText("No class has that code.")).toBeVisible();

  // Stream: the teacher posts, the student comments, the teacher turns comments off.
  await t.page.getByLabel("Share something with your class").fill("Welcome to Biology!");
  await t.page.getByRole("button", { name: "Post", exact: true }).click();
  // The words alone are also in the box they were typed in.
  await expect(t.page.getByText("Posted.")).toBeVisible();
  await expect(t.page.getByText("Welcome to Biology!")).toBeVisible();
  await s.page.goto(classUrl);
  await expect(s.page.getByText("Welcome to Biology!")).toBeVisible();
  await expect(s.page.getByLabel("Share something with your class")).toHaveCount(0);
  await s.page.getByRole("button", { name: "Add a comment" }).click();
  await s.page.getByLabel("Add a class comment").fill("Thanks, see you Monday");
  await s.page.getByRole("button", { name: "Comment" }).click();
  // Saved, not only sent: the teacher reloads right after.
  await expect(s.page.getByText("Comment added.")).toBeVisible();
  await t.page.reload();
  await expect(t.page.getByText("Thanks, see you Monday")).toBeVisible();
  await tab(t.page, "Settings").click();
  await t.page.getByLabel("Students can comment").uncheck();
  await t.page.getByRole("button", { name: "Save" }).click();
  await expect(t.page.getByText("Saved.")).toBeVisible();
  await s.page.reload();
  await expect(s.page.getByRole("button", { name: "Add a comment" })).toHaveCount(0);

  // Classwork: a link, a PDF, and a disguised program that is refused.
  await tab(t.page, "Classwork").click();
  await t.page.getByText("Add material").click();
  await upload(t.page, "cells.pdf", "application/pdf", Buffer.from("%PDF-1.4\n% test file\n"));
  await expect(t.page.getByRole("link", { name: "cells.pdf" })).toBeVisible();
  await upload(t.page, "notes.pdf", "application/pdf", Buffer.from("MZ\x90\x00 not a pdf"));
  await expect(t.page.getByText("This kind of file can't be added.")).toBeVisible();
  await t.page.getByRole("radio", { name: "Link" }).check();
  await t.page.getByLabel("Web address").fill("example.org/cells");
  await t.page.getByLabel("Title (optional)").fill("Cell diagram");
  await t.page.getByRole("button", { name: "Add link" }).click();
  await expect(t.page.getByRole("link", { name: /Cell diagram/ })).toBeVisible();

  await tab(s.page, "Classwork").click();
  await expect(s.page.getByRole("button", { name: "Upload" })).toHaveCount(0);
  const fileHref = await s.page.getByRole("link", { name: "cells.pdf" }).getAttribute("href");
  const download = await s.page.request.get(fileHref!);
  expect(download.status()).toBe(200);
  expect(download.headers()["content-type"]).toBe("application/pdf");
  expect(download.headers()["content-disposition"]).toContain("attachment");

  // Someone outside the class gets nothing, not even a hint the class exists.
  const o = await person(browser, "outsider", "Olu Outsider");
  expect((await o.page.request.get(fileHref!)).status()).toBe(404);
  const outsideClass = await o.page.goto(classUrl);
  expect(outsideClass?.status()).toBe(404);

  // Approval: with it on, joining by link waits for a teacher.
  await tab(t.page, "Settings").click();
  await t.page.getByLabel(/Teachers approve new members/).check();
  await t.page.getByRole("button", { name: "Save" }).click();
  await expect(t.page.getByText("Saved.")).toBeVisible();
  await o.page.goto(`/classes/join/${code}`);
  await o.page.getByRole("button", { name: "Join class" }).click();
  await expect(o.page.getByText(/asked to join/i)).toBeVisible();
  expect((await o.page.goto(classUrl))?.status()).toBe(404);
  await tab(t.page, "People").click();
  await t.page.getByRole("button", { name: "Approve Olu Outsider" }).click();
  await expect(t.page.getByText("Students (2)")).toBeVisible();
  await o.page.goto("/notifications");
  await expect(o.page.getByText("You are now in Biology 101")).toBeVisible();
  await o.page.goto(classUrl);
  await expect(o.page.getByRole("heading", { level: 1, name: "Biology 101" })).toBeVisible();

  // A co-teacher invited by email; the link works only for that address.
  const coEmail = testEmail("coteacher");
  const sent = Date.now() - 1000;
  await t.page.getByLabel("Invite by email").fill(coEmail);
  await t.page.getByLabel("Co-teachers").check();
  await t.page.getByRole("button", { name: "Send invitations" }).click();
  await expect(t.page.getByText("Sent 1 invitation.")).toBeVisible();
  const mail = await latestEmail(coEmail, /Invitation to join Biology 101/, sent);
  const inviteLink = /(https?:\/\/\S+\/classes\/invite\/\S+)/.exec(mail.text)![1]!;
  await s.page.goto(new URL(inviteLink).pathname);
  await expect(s.page.getByText(/sent to another email address/)).toBeVisible();
  const ctxCo = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const co = await ctxCo.newPage();
  await signIn(co, coEmail);
  await finishWelcome(co, "Cleo Coteacher", 5, 1979);
  await expect(co).toHaveURL(/\/home$/);
  await co.goto(new URL(inviteLink).pathname);
  await co.getByRole("button", { name: "Accept and join" }).click();
  await expect(tab(co, "Settings")).toBeVisible();
  // The same email brings them back to the class later. A stranger learns nothing from it.
  await co.goto(inviteLink.slice(new URL(inviteLink).origin.length));
  await expect(tab(co, "Settings")).toBeVisible();
  const { page: nobody } = await person(browser, "nobody", "Nora Nobody");
  await nobody.goto(inviteLink.slice(new URL(inviteLink).origin.length));
  await expect(nobody.getByText(/expired or was already used/)).toBeVisible();
  await expect(nobody.getByText("Biology 101")).toHaveCount(0);
  await nobody.goto("/classes/join/zzzzzzz");
  await expect(nobody.getByRole("heading", { name: "No class with this link" })).toBeVisible();

  // The class meeting: class members join without the lobby.
  await t.page.getByRole("button", { name: "Start class meeting" }).click();
  await expect(t.page).toHaveURL(/\/m\/[a-z-]+$/);
  const meetingPath = new URL(t.page.url()).pathname;
  await s.page.goto(meetingPath);
  await expect(s.page.getByRole("button", { name: "Join now" })).toBeVisible();
  await o.page.goto(meetingPath);
  await expect(o.page.getByRole("button", { name: "Join now" })).toBeVisible();

  // A whiteboard as classwork: students view it even though its link sharing is off.
  await t.page.goto("/boards");
  await t.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(t.page).toHaveURL(/\/boards\/[0-9a-f-]+$/);
  const boardPath = new URL(t.page.url()).pathname;
  await t.page.goto(`${classUrl}/classwork`);
  await t.page.getByText("Add material").click();
  await t.page.getByRole("radio", { name: "Whiteboard" }).check();
  await t.page.getByRole("button", { name: "Add board" }).click();
  await expect(t.page.getByText(/Board added/)).toBeVisible();
  await o.page.goto(`${classUrl}/classwork`);
  await expect(o.page.getByText(/Whiteboard, view only/)).toBeVisible();
  await o.page.goto(boardPath);
  await expect(o.page.getByText("View only")).toBeVisible({ timeout: 20_000 });

  // Removing a student takes away access straight away.
  await t.page.goto(`${classUrl}/people`);
  await removeFromClass(t.page, "Sam Student");
  await expect(t.page.getByText("Students (1)")).toBeVisible();
  expect((await s.page.goto(classUrl))?.status()).toBe(404);
  expect((await s.page.request.get(fileHref!)).status()).toBe(404);

  // Archive: read-only for everyone until restored.
  await tab(t.page, "Settings").click();
  await t.page.getByRole("button", { name: "Archive class" }).click();
  await expect(t.page.getByText("This class is archived.")).toBeVisible();
  await o.page.goto(classUrl);
  await expect(o.page.getByText("Welcome to Biology!")).toBeVisible();
  await t.page.goto(`${classUrl}/classwork`);
  await expect(t.page.getByRole("button", { name: "Upload" })).toHaveCount(0);
  await t.page.goto(`${classUrl}/settings`);
  await t.page.getByRole("button", { name: "Restore class" }).click();
  await expect(t.page.getByText("This class is archived.")).toHaveCount(0);

  for (const c of [t.ctx, s.ctx, o.ctx, ctxCo]) await c.close();
});

test("classes work on a phone", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone layout only");
  const t = await person(browser, "phoneteacher", "Pat Phone");
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Maths");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Maths" })).toBeVisible();
  for (const name of ["Classwork", "People", "Settings", "Stream"]) {
    await tab(t.page, name).click();
    await expect(tab(t.page, name)).toHaveAttribute("aria-current", "page");
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    const results = await new AxeBuilder({ page: t.page }).analyze();
    expect(results.violations, name).toEqual([]);
  }
  const overflow = await t.page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
  await t.ctx.close();
});

test("a long stream comes in pages, and new comments always show", async ({ browser }) => {
  const t = await person(browser, "stream", "Tess Teacher");
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Long year");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Long year" })).toBeVisible();
  const classId = new URL(t.page.url()).pathname.split("/")[2]!;
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  await client.query(
    `INSERT INTO class_post (id, "classId", "authorId", body, "createdAt")
     SELECT $1 || i, $2, (SELECT "ownerId" FROM classroom WHERE id = $2), 'Post ' || i || '.',
       now() AT TIME ZONE 'UTC' - i * interval '1 hour' FROM generate_series(1, 30) i`,
    [randomUUID(), classId],
  );
  await client.query(
    `INSERT INTO class_comment (id, "postId", "authorId", body, "createdAt")
     SELECT p.id || c, p.id, p."authorId", 'Comment ' || c || '.', now() AT TIME ZONE 'UTC' + c * interval '1 second'
     FROM class_post p, generate_series(1, 201) c WHERE p."classId" = $1 AND p.body = 'Post 1.'`,
    [classId],
  );
  await client.end();
  await t.page.goto(`/classes/${classId}`);
  await expect(t.page.getByRole("article")).toHaveCount(25);
  await expect(t.page.getByText("Comment 201.")).toBeVisible();
  await t.page.getByRole("link", { name: "Older posts" }).click();
  await expect(t.page.getByText("Post 26.")).toBeVisible();
  await expect(t.page.getByRole("article")).toHaveCount(5);
  await expect(t.page.getByRole("link", { name: "Older posts" })).toHaveCount(0);
  await t.page.getByRole("link", { name: "Newest posts" }).click();
  await expect(t.page.getByText("Post 1.", { exact: true })).toBeVisible();
});
