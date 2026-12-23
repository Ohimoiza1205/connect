import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import {
  databaseUrl,
  finishWelcome,
  latestCode,
  latestEmail,
  randomIp,
  signIn,
  testEmail,
} from "./helpers";
import { withOwnApp } from "./own-app";

// D-072: a private test. Only people who were invited can make an account.
databaseUrl();
test.describe.configure({ timeout: 100_000 });
test.use({ actionTimeout: 15_000 });

test("only invited people make an account, and nobody learns who was invited", async ({
  browser,
  request,
}) => {
  test.skip(test.info().project.name === "phone", "the rules do not depend on the screen");
  await withOwnApp(request, 3198, async ({ url, database, db }) => {
    const open = async () =>
      (
        await browser.newContext({
          baseURL: url,
          extraHTTPHeaders: { "x-forwarded-for": randomIp() },
        })
      ).newPage();
    const [owner, teacher, stranger] = await Promise.all([open(), open(), open()]);
    await joinFromInvite(
      owner,
      await ownerInvitePath(testEmail("joinowner"), "owner", database),
      "Olu Owner",
    );
    const teacherEmail = testEmail("jointeacher");
    await signIn(teacher, teacherEmail, database);
    await finishWelcome(teacher, "Tia Teacher", 4, 1980);
    await expect(teacher).toHaveURL(/\/home$/);

    await owner.goto("/admin/joining");
    await owner.getByRole("button", { name: "Let in only invited people" }).click();
    await expect(owner.getByText("Only invited people can make an account now.")).toBeVisible();
    // One mistake in the list and nobody is added, so nothing has to be sorted out afterwards.
    const invited = testEmail("joinfriend");
    await owner.getByLabel("Email addresses").fill(`${invited}\nnot-an-address`);
    await owner.getByRole("button", { name: "Add to the list" }).click();
    await expect(owner.getByText(/"not-an-address" is not an email address/)).toBeVisible();
    await owner
      .getByLabel("Email addresses")
      .fill(`Fay Friend <${invited.toUpperCase()}>, ${teacherEmail}\n${testEmail("joinother")}`);
    await owner.getByRole("button", { name: "Add to the list" }).click();
    await expect(
      owner.getByText(/2 people can make an account, .* 1 already has an account\.$/),
    ).toBeVisible();
    await expect(owner.getByRole("cell", { name: invited, exact: true })).toBeVisible();
    await latestEmail(invited, /Olu Owner invited you to try Connect/);

    // A stranger gets a code like everybody, and is told only when it was right.
    const outside = testEmail("joinstranger");
    const refuse = async (address: string) => {
      await stranger.goto("/sign-up");
      await expect(stranger.getByText(/Connect is by invitation for now/)).toBeVisible();
      await stranger.getByLabel("Email").fill(address);
      const started = Date.now() - 200;
      await stranger.getByRole("button", { name: "Create account" }).click();
      await stranger.getByLabel("Digit 1").pressSequentially(await latestCode(address, started));
      await expect(stranger.getByText(/this email address was not invited/)).toBeVisible();
      const r = await db.query('SELECT 1 FROM "user" WHERE email = $1', [address]);
      expect(r.rowCount).toBe(0);
    };
    await refuse(outside);

    // A teacher can bring in students by email. An invitation that ran out does not count.
    const [{ id: teacherId }] = (
      await db.query<{ id: string }>('SELECT id FROM "user" WHERE email = $1', [teacherEmail])
    ).rows as [{ id: string }];
    const c = randomUUID();
    await db.query(
      `INSERT INTO classroom (id, name, code, "ownerId", "updatedAt") VALUES ($1, 'Biology', 'joincode1', $2, now())`,
      [c, teacherId],
    );
    await db.query(
      `INSERT INTO class_member (id, "classId", "userId", role, state) VALUES ($1, $2, $3, 'owner', 'active')`,
      [randomUUID(), c, teacherId],
    );
    await teacher.goto(`/classes/${c}/people`);
    await expect(
      teacher.getByText(/The class code is for people who have an account/),
    ).toBeVisible();
    await teacher.getByLabel("Invite by email").fill(outside);
    await teacher.getByRole("button", { name: /^(Send|Invite)/ }).click();
    await expect(teacher.getByText("Sent 1 invitation.")).toBeVisible();
    await db.query(`UPDATE class_invite SET "expiresAt" = now() - interval '1 day'`);
    await db.query("DELETE FROM rate_bucket");
    await refuse(outside);
    await db.query(`UPDATE class_invite SET "expiresAt" = now() + interval '1 day'`);
    await signIn(stranger, outside, database);
    await finishWelcome(stranger, "Sam Student", 4, 1990);
    await expect(stranger).toHaveURL(/\/home$/);

    // A meeting that is long over lets nobody in, one of this week does.
    const guest = testEmail("joinguest");
    const m = randomUUID();
    await db.query(
      `INSERT INTO meeting (id, code, "hostId", kind, title, "startsAt", "durationMin", "timeZone", "updatedAt")
       VALUES ($1, 'abc-defg-hij', $2, 'scheduled', 'Hello', now() - interval '9 days', 30, 'UTC', now())`,
      [m, teacherId],
    );
    await db.query(`INSERT INTO meeting_invite (id, "meetingId", email) VALUES ($1, $2, $3)`, [
      randomUUID(),
      m,
      guest,
    ]);
    const visitor = await open();
    await visitor.goto("/sign-up");
    await visitor.getByLabel("Email").fill(guest);
    await visitor.getByRole("button", { name: "Create account" }).click();
    await visitor.getByLabel("Digit 1").pressSequentially(await latestCode(guest));
    await expect(visitor.getByText(/this email address was not invited/)).toBeVisible();
    await db.query(`UPDATE meeting SET "startsAt" = now() - interval '1 day'`);
    await signIn(visitor, guest, database);
    await finishWelcome(visitor, "Gia Guest", 4, 1990);
    await expect(visitor).toHaveURL(/\/home$/);

    // A slip in the birth year does not use the invitation up.
    const hasty = await open();
    await signIn(hasty, invited, database);
    await finishWelcome(hasty, "Fay Friend", 4, new Date().getFullYear());
    await expect(hasty).toHaveURL(/\/too-young$/);

    // The invited friend joins and leaves the list. The other one is taken off it.
    const friend = await open();
    await signIn(friend, invited, database);
    await finishWelcome(friend, "Fay Friend", 4, 1990);
    await expect(friend).toHaveURL(/\/home$/);
    await owner.reload();
    await expect(owner.getByRole("cell", { name: invited, exact: true })).toHaveCount(0);
    await owner.getByRole("button", { name: /^Remove/ }).click();
    await expect(owner.getByText(/^Taken off the list\./)).toBeVisible();
    // People with an account were never asked.
    const again = await open();
    await signIn(again, teacherEmail, database);
    await expect(again).toHaveURL(/\/home$/);

    await owner.getByRole("button", { name: "Open to everyone" }).click();
    await expect(owner.getByRole("heading", { name: "Open to everyone" })).toBeVisible();
    await owner.goto("/admin/audit");
    await expect(
      owner.getByRole("listitem").filter({ hasText: "Invited people to make an account" }).first(),
    ).toBeVisible();
  });
});
