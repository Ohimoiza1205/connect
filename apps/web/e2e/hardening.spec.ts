import { createHash, randomUUID } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import { joinFromInvite, openAct, ownerInvitePath } from "./admin-helpers";
import { databaseUrl, finishWelcome, latestCode, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

databaseUrl(); // loads .env.local for local runs

// The attacks found in the December 2026 security review, tried for real against the running app.

test.describe.configure({ timeout: 180_000 });
test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "server rules do not depend on the screen");
});

async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

async function person(browser: Browser, label: string, name: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(label);
  await signIn(page, email);
  await finishWelcome(page, name, 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page, email };
}

const post = (page: Page, path: string, data: unknown = {}) =>
  page.request.post(path, { data, headers: { origin: new URL(page.url()).origin } });

test("a prefetch header does not switch off the security headers", async ({ request }) => {
  const prefetches: Record<string, string>[] = [
    { "next-router-prefetch": "1" },
    { purpose: "prefetch" },
  ];
  for (const headers of prefetches) {
    const res = await request.get("/admin/sign-in", { headers });
    expect(res.headers()["content-security-policy"], JSON.stringify(headers)).toContain("nonce-");
  }
});

test("only the sign-in endpoints Connect uses exist", async ({ browser }) => {
  const { ctx, page, email } = await person(browser, "endpoints", "Eve Endpoint");
  for (const path of [
    "update-user",
    "change-email",
    "delete-user",
    "sign-up/email",
    "email-otp/check-verification-otp",
    "email-otp/reset-password",
    "revoke-sessions",
  ]) {
    const res = await post(page, `/api/auth/${path}`, { name: "Connect Support", email });
    expect(res.status(), path).toBe(404);
  }
  const [row] = await sql<{ name: string }>('SELECT name FROM "user" WHERE email = $1', [email]);
  expect(row!.name).toBe("Eve Endpoint");
  await ctx.close();
});

test("a stranger cannot replace a code or guess it", async ({ browser }) => {
  const email = testEmail("guess");
  const victim = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const attacker = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await victim.newPage();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  const started = Date.now() - 1000;
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const code = await latestCode(email, started);
  const origin = new URL(page.url()).origin;
  // A stranger asks for the same address: the code the person already has stays the right one.
  const asked = Date.now() - 100;
  const again = await attacker.request.post("/api/auth/email-otp/send-verification-otp", {
    data: { email, type: "sign-in" },
    headers: { origin },
  });
  expect(again.ok()).toBe(true);
  expect(await latestCode(email, asked)).toBe(code);
  const wrong = code === "000000" ? "111111" : "000000";
  const tries = await Promise.all(
    Array.from({ length: 40 }, () =>
      attacker.request.post("/api/auth/sign-in/email-otp", {
        data: { email, otp: wrong },
        headers: { origin },
      }),
    ),
  );
  expect(tries.every((r) => !r.ok())).toBe(true);
  expect(tries.filter((r) => r.status() === 429).length).toBeGreaterThanOrEqual(25);
  await Promise.all([victim.close(), attacker.close()]);
});

test("oversized requests are refused before they are read", async ({ browser }) => {
  const { ctx, page } = await person(browser, "bigbody", "Bea Big");
  const res = await post(page, "/api/meetings/abc-defg-hij/enter", { name: "x".repeat(200_000) });
  expect(res.ok()).toBe(false);
  expect(res.status()).toBeLessThan(500);
  await ctx.close();
});

test("a paused account can do nothing, and cannot un-pause itself", async ({ browser }) => {
  const { ctx, page, email } = await person(browser, "paused", "Pat Paused");
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const boardId = new URL(page.url()).pathname.split("/").at(-1)!;
  // The session is left in place on purpose: the status alone has to be enough.
  await sql(`UPDATE "user" SET status = 'suspended' WHERE email = $1`, [email]);
  for (const path of [`/api/boards/${boardId}/ticket`, `/api/boards/${boardId}/versions`]) {
    expect([401, 403, 404], path).toContain((await post(page, path)).status());
  }
  expect((await page.request.get("/api/me/pulse")).status()).toBe(401);
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/suspended$/);
  const [row] = await sql<{ status: string }>('SELECT status FROM "user" WHERE email = $1', [
    email,
  ]);
  expect(row!.status).toBe("suspended");
  await ctx.close();
});

test("lifting a pause does not stand in for a parent's approval", async ({ browser }) => {
  const { ctx: childCtx, email } = await person(browser, "child", "Kit Child");
  const [child] = await sql<{ id: string }>(
    `UPDATE "user" SET "birthDate" = (now() - interval '12 years 6 months')::date,
       "isMinor" = true, status = 'suspended' WHERE email = $1 RETURNING id`,
    [email],
  );
  const staff = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const admin = await staff.newPage();
  await joinFromInvite(admin, await ownerInvitePath(testEmail("owner")), "Olu Owner");
  await admin.goto(`/admin/users/${child!.id}`);
  await openAct(admin, "Let them back in");
  await admin.locator("#reason-suspend").fill("Checked with the school");
  await admin.getByRole("button", { name: "End the pause" }).click();
  await expect(admin.getByText(/still waiting for a parent/)).toBeVisible();
  const [row] = await sql<{ status: string }>('SELECT status FROM "user" WHERE id = $1', [
    child!.id,
  ]);
  expect(row!.status).toBe("pending_guardian");
  await Promise.all([childCtx.close(), staff.close()]);
});

test("leaving a class ends access to its meeting at once", async ({ browser }) => {
  const t = await person(browser, "hteacher", "Tess Teacher");
  const s = await person(browser, "hstudent", "Sam Student");
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("Chemistry");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();
  const classId = new URL(t.page.url()).pathname.split("/").at(-1)!;
  const code = (await t.page.getByTestId("class-code").textContent())!.trim();
  await s.page.goto(`/classes/join/${code}`);
  await s.page.getByRole("button", { name: "Join class" }).click();
  await expect(s.page).toHaveURL(new RegExp(`/classes/${classId}`));

  // The student was once a co-teacher, and joined the meeting as one.
  await sql(
    `UPDATE class_member SET role = 'coteacher' WHERE "classId" = $1 AND role = 'student'`,
    [classId],
  );
  await t.page.goto(`/classes/${classId}`);
  await t.page.getByRole("button", { name: /class meeting/i }).click();
  await expect(t.page).toHaveURL(/\/m\//);
  const meetingCode = new URL(t.page.url()).pathname.split("/").at(-1)!;
  const entered = await post(s.page, `/api/meetings/${meetingCode}/enter`);
  expect((await entered.json()).kind).toBe("admitted");
  expect(
    (await post(s.page, `/api/meetings/${meetingCode}/moderate`, { action: "lock" })).ok(),
  ).toBe(true);

  // No longer a teacher: the power to moderate goes with it, without rejoining.
  await sql(
    `UPDATE class_member SET role = 'student' WHERE "classId" = $1 AND role = 'coteacher'`,
    [classId],
  );
  expect(
    (await post(s.page, `/api/meetings/${meetingCode}/moderate`, { action: "unlock" })).status(),
  ).toBe(403);
  expect((await post(t.page, `/api/meetings/${meetingCode}/enter`)).ok()).toBe(true);
  expect(
    (await post(t.page, `/api/meetings/${meetingCode}/moderate`, { action: "unlock" })).ok(),
  ).toBe(true);

  // Leaves the class: no place in the meeting is left behind to come back to.
  await s.page.goto(`/classes/${classId}`);
  await s.page.goto(`/classes/${classId}/people`);
  await s.page.getByRole("button", { name: "Leave this class" }).click();
  await s.page.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(s.page).toHaveURL(/\/classes$/);
  const [left] = await sql<{ n: string }>(
    `SELECT count(*) AS n FROM meeting_attendee a JOIN "user" u ON u.id = a."userId"
     WHERE u.email = $1`,
    [s.email],
  );
  expect(Number(left!.n)).toBe(0);
  const back = await post(s.page, `/api/meetings/${meetingCode}/enter`);
  expect((await back.json()).kind).not.toBe("admitted");
  await Promise.all([t.ctx.close(), s.ctx.close()]);
});

test("a stranger cannot use up someone's sign-in codes", async ({ browser }) => {
  const { ctx, page, email } = await person(browser, "locked", "Lou Locked");
  const hash = createHash("sha256").update(email).digest("hex");
  // As if strangers on many networks had asked for every code this hour allows.
  await sql(
    `INSERT INTO rate_bucket ("key", "count", "expiresAt")
     VALUES ($1, 1000, now() AT TIME ZONE 'UTC' + interval '1 hour')
     ON CONFLICT ("key") DO UPDATE SET "count" = 1000`,
    [`code:${hash}:total`],
  );
  await sql('DELETE FROM session WHERE "userId" = (SELECT id FROM "user" WHERE email = $1)', [
    email,
  ]);
  const asked = Date.now() - 100;
  const res = await post(page, "/api/auth/email-otp/send-verification-otp", {
    email,
    type: "sign-in",
  });
  expect(res.ok()).toBe(true);
  const otp = await latestCode(email, asked);
  expect((await post(page, "/api/auth/sign-in/email-otp", { email, otp })).ok()).toBe(true);
  await ctx.close();
});

test("handed-in boards, archived classes and new owners", async ({ browser }) => {
  const t = await person(browser, "h2teacher", "Tara Teacher");
  const s = await person(browser, "h2student", "Sid Student");
  const [ids] = await sql<{ t: string; s: string }>(
    `SELECT (SELECT id FROM "user" WHERE email = $1) AS t,
            (SELECT id FROM "user" WHERE email = $2) AS s`,
    [t.email, s.email],
  );
  await t.page.goto("/classes/new");
  await t.page.getByLabel("Class name").fill("History");
  await t.page.getByRole("button", { name: "Create class" }).click();
  await expect(t.page.getByRole("heading", { level: 1, name: "History" })).toBeVisible();
  const classId = new URL(t.page.url()).pathname.split("/").at(-1)!;
  await sql(
    `INSERT INTO class_member (id, "classId", "userId", role) VALUES (gen_random_uuid(), $1, $2, 'student')`,
    [classId, ids!.s],
  );
  await s.page.goto("/boards");
  await s.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(s.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const boardId = new URL(s.page.url()).pathname.split("/").at(-1)!;
  await sql(`UPDATE board SET "linkAccess" = 'edit' WHERE id = $1`, [boardId]);
  await sql(
    `WITH a AS (
       INSERT INTO assignment (id, "classId", "authorId", title, "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, 'Essay', now()) RETURNING id
     ), w AS (
       INSERT INTO submission (id, "assignmentId", "studentId", state, "updatedAt")
       SELECT gen_random_uuid(), a.id, $3, 'turned_in', now() FROM a RETURNING id
     )
     INSERT INTO submission_item (id, "submissionId", kind, title, "boardId")
     SELECT gen_random_uuid(), w.id, 'board', 'My board', $4 FROM w`,
    [classId, ids!.t, ids!.s, boardId],
  );
  const readOnly = async (page: Page) =>
    ((await (await post(page, `/api/boards/${boardId}/ticket`)).json()) as { readOnly?: boolean })
      .readOnly;
  // Nobody changes it while it is handed in: not the student, not a friend with the link.
  const friend = await person(browser, "h2friend", "Finn Friend");
  expect(await readOnly(s.page)).toBe(true);
  expect(await readOnly(friend.page)).toBe(true);
  await s.page.reload();
  await expect(s.page.getByText("Turned in. Take the work back to change it.")).toBeVisible();

  // The class meeting: everyone in it, then the class is archived.
  await t.page.goto(`/classes/${classId}`);
  await t.page.getByRole("button", { name: /class meeting/i }).click();
  await expect(t.page).toHaveURL(/\/m\//);
  const code = new URL(t.page.url()).pathname.split("/").at(-1)!;
  expect((await (await post(s.page, `/api/meetings/${code}/enter`)).json()).kind).toBe("admitted");
  expect((await post(s.page, `/api/meetings/${code}/board`)).ok()).toBe(true);
  await sql(`UPDATE classroom SET "archivedAt" = now() WHERE id = $1`, [classId]);
  expect((await post(s.page, `/api/meetings/${code}/board`)).status()).toBe(404);
  // An archived class can no longer give work back, so the student has their board again.
  expect(await readOnly(s.page)).toBe(false);
  await Promise.all([t.ctx.close(), s.ctx.close(), friend.ctx.close()]);
});

test("asking for a Connect Admin code says the same to everyone", async ({ browser }) => {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await page.goto("/admin/sign-in");
  await page.getByLabel("Your Admin email").fill(testEmail("nobody"));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Two codes" })).toBeVisible();
  await page.getByLabel("Code from the email").fill("123456");
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.getByText(/not (a )?staff|no account|does not exist/i)).toHaveCount(0);
  await ctx.close();
});

test("the sync server's questions need a signature", async ({ request }) => {
  const body = JSON.stringify({ checks: [] });
  const ts = String(Math.floor(Date.now() / 1000));
  const mac = createHash("sha256").update(body).digest("hex");
  const res = await request.post("/api/internal/board-access", {
    data: body,
    headers: { "content-type": "application/json", "x-connect-ts": ts, "x-connect-mac": mac },
  });
  expect(res.status()).toBe(404);
  const hook = await request.post("/api/livekit/webhook", {
    data: "{}",
    headers: { authorization: "nope" },
  });
  expect(hook.status()).toBe(404);
});

test("someone the database no longer allows is taken out of a live call", async ({ browser }) => {
  test.skip(!process.env.LIVEKIT_URL || !process.env.JOBS_SECRET, "needs LiveKit and JOBS_SECRET");
  const ctx = () =>
    browser.newContext({
      permissions: ["camera", "microphone"],
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    });
  const [hostCtx, guestCtx] = [await ctx(), await ctx()];
  const host = await hostCtx.newPage();
  await signIn(host, testEmail("livehost"));
  await finishWelcome(host, "Lena Host", 4, 1980);
  await expect(host).toHaveURL(/\/home$/);
  await host.getByRole("button", { name: "New meeting" }).click();
  await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
  const code = new URL(host.url()).pathname.split("/").at(-1)!;
  await sql(`UPDATE meeting SET lobby = 'nobody' WHERE code = $1`, [code]);
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  const guest = await guestCtx.newPage();
  await guest.goto(host.url());
  await guest.getByLabel("Your name").fill("Gil Guest");
  await guest.getByRole("button", { name: /join/i }).first().click();
  await expect(host.getByText("Gil Guest (Guest)", { exact: true })).toBeVisible({
    timeout: 20_000,
  });

  // Only the database changes, as if the message to the media server had been lost.
  await sql(
    `UPDATE meeting_attendee SET state = 'removed' WHERE "displayName" = 'Gil Guest'
       AND "meetingId" = (SELECT id FROM meeting WHERE code = $1)`,
    [code],
  );
  const tick = await host.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
    timeout: 60_000,
  });
  expect(tick.ok()).toBe(true);
  await expect(host.getByText("Gil Guest (Guest)", { exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });
  // The host is still there.
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  await Promise.all([hostCtx.close(), guestCtx.close()]);
});

test("files sent together cannot go over someone's space, and the zero character does no harm", async ({
  browser,
}) => {
  const { page, email } = await person(browser, "space", "Sam Space");
  const [me] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [email]);
  // A class of their own, to add files to.
  const classId = randomUUID();
  await sql(
    `INSERT INTO classroom (id, name, "ownerId", code, "updatedAt") VALUES ($1, 'Space', $2, $3, now())`,
    [classId, me!.id, classId.slice(0, 8)],
  );
  await sql(
    `INSERT INTO class_member (id, "classId", "userId", role, state) VALUES ($1, $2, $3, 'owner', 'active')`,
    [randomUUID(), classId, me!.id],
  );
  // Almost everything is used: 25 bytes are left, enough for two files of 10.
  await sql(
    `INSERT INTO stored_file (id, "ownerId", name, mime, "sizeBytes", sha256) VALUES ($1, $2, 'big', 'text/plain', $3, '')`,
    [randomUUID(), me!.id, 500 * 1024 * 1024 - 25],
  );
  const answers = await page.evaluate(
    async (url) =>
      Promise.all(
        ["a", "b", "c", "d"].map((n) => {
          const form = new FormData();
          form.set("file", new File(["0123456789"], `${n}.txt`));
          form.set("title", `Notes\0 ${n}`);
          return fetch(url, { method: "POST", body: form }).then((r) => r.status);
        }),
      ),
    `/api/classes/${classId}/files`,
  );
  expect(answers.sort()).toEqual([200, 200, 413, 413]);
  const titles = await sql<{ title: string }>(
    `SELECT title FROM class_material WHERE "classId" = $1`,
    [classId],
  );
  expect(titles.every((t) => /^Notes ?[a-d]$/.test(t.title))).toBe(true);

  // A file that belongs to nothing gives its space back after a day. The others stay.
  test.skip(!process.env.JOBS_SECRET, "JOBS_SECRET is not set");
  await sql(`UPDATE stored_file SET "createdAt" = now() - interval '2 days' WHERE "ownerId" = $1`, [
    me!.id,
  ]);
  await sql(`DELETE FROM reminder_sent WHERE key LIKE 'retention:%'`);
  const tick = await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
  });
  expect(tick.ok()).toBe(true);
  const left = await sql<{ name: string }>(`SELECT name FROM stored_file WHERE "ownerId" = $1`, [
    me!.id,
  ]);
  expect(left.map((f) => f.name)).not.toContain("big");
  expect(left).toHaveLength(2);
});
