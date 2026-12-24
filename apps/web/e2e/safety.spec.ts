import { expect, test, type Browser, type Page } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import {
  databaseUrl,
  finishWelcome,
  latestEmail,
  openPeople,
  randomIp,
  signIn,
  sql,
  testEmail,
  removeFromClass,
} from "./helpers";

// Ways around removing, blocking and reporting, each one done for real in an attack (D-063).
databaseUrl();
test.describe.configure({ timeout: 120_000 });

async function person(browser: Browser, name: string, year = 1985) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 3, year);
  await expect(page).toHaveURL(/\/home$/);
  return { ctx, page, email, name };
}
type Person = Awaited<ReturnType<typeof person>>;
const YOUNG = new Date().getUTCFullYear() - 15;

const letters = (n: number) =>
  Array.from({ length: n }, () => "abcdefghjkmnpqrstuvwxyz"[Math.floor(Math.random() * 23)]).join(
    "",
  );

async function makeClass(teacher: Page, name: string) {
  await teacher.goto("/classes/new");
  await teacher.getByLabel("Class name").fill(name);
  await teacher.getByRole("button", { name: "Create class" }).click();
  await expect(teacher.getByRole("heading", { level: 1, name })).toBeVisible();
  const code = (await teacher.getByTestId("class-code").textContent())!.trim();
  return { url: teacher.url(), code };
}

async function join(who: Page, code: string) {
  await who.goto(`/classes/join/${code}`);
  await who.getByRole("button", { name: "Join class" }).click();
  // The page they join on shows the class's name too, so wait until they are in, or asked.
  await expect(async () => {
    const asked = await who.getByText(/^You asked to join\./).isVisible();
    expect(asked || !who.url().includes("/join/")).toBe(true);
  }).toPass();
}

async function invite(teacher: Page, url: string, email: string, coteacher = false) {
  await teacher.goto(`${url}/people`);
  await teacher.getByLabel("Invite by email").fill(email);
  if (coteacher) await teacher.getByLabel(/co-?teachers?/i).check();
  await teacher.getByRole("button", { name: "Send invitations" }).click();
  await expect(teacher.getByText("Sent 1 invitation.")).toBeVisible();
}

async function message(from: Person, to: Person, words: string) {
  await from.page.goto("/messages/new");
  await from.page.getByLabel(/^Name/).fill(to.name);
  await from.page.getByRole("button", { name: `Message ${to.name}` }).click();
  await expect(from.page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  await from.page.getByLabel("Message", { exact: true }).fill(words);
  await from.page.getByLabel("Message", { exact: true }).press("Enter");
  await expect(from.page.getByRole("region", { name: "Messages" }).getByText(words)).toBeVisible();
  return from.page.url();
}

test("someone removed from a class can only ask to come back", async ({ browser }) => {
  const [teacher, second, student] = [
    await person(browser, "Tess Teacher"),
    await person(browser, "Cody Coteacher"),
    await person(browser, "Remo Removed"),
  ];
  const { url, code } = await makeClass(teacher.page, "Biology");
  await join(student.page, code);
  await expect(student.page.getByRole("heading", { level: 1, name: "Biology" })).toBeVisible();
  const since = Date.now() - 1000;
  await invite(teacher.page, url, second.email, true);
  const mail = await latestEmail(second.email, /Biology/, since);
  await second.page.goto(/https?:\S+\/classes\/invite\/\S+/.exec(mail.text)![0]);
  await second.page.getByRole("button", { name: "Accept and join" }).click();
  await expect(second.page).toHaveURL(url);

  // The co-teacher keeps a way in for later, on a second address.
  const spare = await person(browser, "Spare Account");
  const later = Date.now() - 1000;
  await invite(second.page, url, spare.email, true);
  const spareMail = await latestEmail(spare.email, /Biology/, later);

  for (const name of [student.name, second.name]) {
    await teacher.page.goto(`${url}/people`);
    await removeFromClass(teacher.page, name);
    await expect(teacher.page.getByRole("button", { name: `Options for ${name}` })).toHaveCount(0);
  }
  await spare.page.goto(/https?:\S+\/classes\/invite\/\S+/.exec(spareMail.text)![0]);
  await spare.page.getByRole("button", { name: "Accept and join" }).click();
  await expect(spare.page.getByText(/expired or was already used/)).toBeVisible();

  await join(student.page, code);
  await expect(student.page.getByText(/^You asked to join\./)).toBeVisible();
  expect((await student.page.goto(url))!.status()).toBe(404);
  await teacher.page.goto(`${url}/people`);
  await expect(teacher.page.getByText(/^Was removed from this class on/)).toBeVisible();
  // Refused, and they press Join again: still only asking.
  await teacher.page.getByRole("button", { name: `Decline ${student.name}` }).click();
  await expect(teacher.page.getByText(/^Was removed/)).toHaveCount(0);
  await join(student.page, code);
  await expect(student.page.getByText(/^You asked to join\./)).toBeVisible();
  expect((await student.page.goto(url))!.status()).toBe(404);
  await teacher.page.goto(`${url}/people`);
  await teacher.page.getByRole("button", { name: `Approve ${student.name}` }).click();
  await expect(
    teacher.page.getByRole("button", { name: `Options for ${student.name}` }),
  ).toBeVisible();
  expect((await student.page.goto(url))!.status()).toBe(200);
});

test("a block closes every private way, and nobody is told", async ({ browser }) => {
  const [adult, child] = [
    await person(browser, "Adam Adult"),
    await person(browser, "Cleo Child", YOUNG),
  ];
  const { url, code } = await makeClass(adult.page, "Chess club");
  await join(child.page, code);
  await expect(child.page.getByRole("heading", { level: 1, name: "Chess club" })).toBeVisible();

  // What was deleted before the report still shows that it was there.
  const talk = await message(adult, child, "Send me a photo");
  await message(adult, child, "Just joking");
  await child.page.goto(talk);
  await expect(
    child.page.getByRole("paragraph").filter({ hasText: "Send me a photo" }),
  ).toBeVisible();
  await sql(
    `UPDATE direct_message SET body = NULL, "deletedAt" = now() AT TIME ZONE 'UTC'
     WHERE body = 'Send me a photo' AND "conversationId" = $1`,
    [talk.split("/").at(-1)],
  );

  // A whiteboard shared by link, and a call that both left without hanging up.
  await adult.page.goto("/boards");
  await adult.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(adult.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const board = adult.page.url();
  await sql(`UPDATE board SET "linkAccess" = 'edit' WHERE id = $1`, [board.split("/").at(-1)]);
  expect((await child.page.goto(board))!.status()).toBe(200);
  await adult.page.goto(talk);
  let call: string | null = null;
  if (process.env.LIVEKIT_URL) {
    await adult.page.getByRole("button", { name: "Call", exact: true }).click();
    await expect(adult.page).toHaveURL(/\/m\//);
    call = new URL(adult.page.url()).pathname.split("/").at(-1)!;
    await child.page.goto("/home");
    const ring = child.page.getByRole("alertdialog", { name: /is calling/ });
    await ring.getByRole("button", { name: /^(Answer|Accept)/ }).click();
    await expect(child.page).toHaveURL(/\/m\//);
    await expect(child.page.getByRole("button", { name: "End call" })).toBeVisible();
    await adult.page.goto("about:blank");
    await child.page.goto("about:blank");
  }

  // Reported and blocked from the class's list of people.
  await child.page.goto(`${url}/people`);
  await child.page.getByRole("button", { name: `Options for ${adult.name}` }).click();
  await child.page.getByRole("link", { name: "Block or report" }).click();
  await expect(child.page.getByRole("radio", { name: /^Adam Adult/ })).toBeChecked();
  await child.page.getByRole("button", { name: "Send report" }).click();
  await expect(child.page.getByText("Choose what is wrong.")).toBeVisible();
  await child.page.getByLabel("I am worried about someone's safety").check();
  await child.page.getByLabel(/^What happened/).fill("He asks for photos");
  await child.page.getByRole("button", { name: "Send report" }).click();
  await expect(
    child.page.getByText(/sent to the Connect team\. They are blocked too/),
  ).toBeVisible();
  const [report] = await sql<{ excerpt: string; place: string }>(
    `SELECT excerpt, place FROM user_report r JOIN "user" u ON u.id = r."targetId" WHERE u.email = $1`,
    [adult.email],
  );
  expect(report!.place).toBe("Class: Chess club");
  expect(report!.excerpt).toMatch(/\(deleted by the sender, .* UTC\)[\s\S]*Just joking/);

  // Nothing private is left, on either side.
  expect((await child.page.goto(board))!.status()).toBe(404);
  await child.page.goto("/boards");
  await expect(child.page.getByText(adult.name)).toHaveCount(0);
  if (call) {
    for (const p of [adult, child]) {
      await p.page.goto("/home");
      const res = await p.page.request.post(`/api/meetings/${call}/enter`, {
        data: {},
        headers: { origin: new URL(p.page.url()).origin },
      });
      expect(await res.json()).toMatchObject({ kind: "refused" });
    }
  }
  await adult.page.goto(talk);
  await expect(
    adult.page.getByText("You can't message or call this person on Connect."),
  ).toBeVisible();

  // An invitation with words in the class name is not delivered, and the sender sees no difference.
  const other = await makeClass(adult.page, "Why did you block me");
  await invite(adult.page, other.url, child.email);
  await expect(
    latestEmail(child.email, /Why did you block me/).then(
      () => "arrived",
      () => "nothing",
    ),
  ).resolves.toBe("nothing");
  // The class itself goes on for both.
  expect((await child.page.goto(url))!.status()).toBe(200);
});

test("a meeting cannot be used to keep writing to a child who left the class", async ({
  browser,
}) => {
  const [adult, child] = [
    await person(browser, "Hugo Host"),
    await person(browser, "Kira Kid", YOUNG),
  ];
  const { url, code } = await makeClass(adult.page, "Guitar");
  await join(child.page, code);
  await expect(child.page.getByRole("heading", { level: 1, name: "Guitar" })).toBeVisible();
  const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await adult.page.goto("/meetings/new");
  await adult.page.getByLabel("Title").fill("Practice");
  await adult.page.getByLabel("Date").fill(day);
  const invitees = adult.page.getByLabel("Invite people");
  await expect(async () => {
    await invitees.fill("");
    await invitees.fill("Kira");
    await adult.page.getByRole("option", { name: /Kira Kid/ }).click({ timeout: 1000 });
  }).toPass();
  await adult.page.getByRole("button", { name: /^(Save|Schedule|Send inv)/ }).click();
  await expect(adult.page.getByText("1 person got an invitation.")).toBeVisible();
  const meeting = adult.page.url().split("?")[0]!;

  await child.page.goto(url);
  await sql(`DELETE FROM class_member WHERE "userId" = (SELECT id FROM "user" WHERE email = $1)`, [
    child.email,
  ]);
  const since = Date.now() - 1000;
  await adult.page.goto(`${meeting}/edit`);
  await adult.page.getByLabel("Title").fill("Add me elsewhere");
  await adult.page.getByRole("button", { name: /^(Save|Schedule|Send inv)/ }).click();
  await expect(adult.page).toHaveURL(/saved=/);
  const mail = await latestEmail(child.email, /./, since);
  expect(mail.subject).toMatch(/Practice/);
  expect(mail.text).not.toContain("Add me elsewhere");
  await child.page.goto("/meetings");
  await expect(child.page.getByText("Add me elsewhere")).toHaveCount(0);
});

test("anyone in a call can report, also a guest, and staff see where it was", async ({
  browser,
  page,
}, info) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  const host = await person(browser, "Mona Host");
  const words = `Shouting at everyone ${Date.now()}`;
  await host.page.getByRole("button", { name: "New meeting" }).click();
  await expect(host.page).toHaveURL(/\/m\/[a-z-]+$/);
  const link = host.page.url();
  await host.page.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.page.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const guest = await ctx.newPage();
  await guest.goto(link);
  await guest.getByLabel("Your name").fill("Gus");
  await guest.getByRole("button", { name: /^(Ask to join|Join)/ }).click();
  await openPeople(host.page);
  await host.page.getByRole("button", { name: "Admit Gus" }).click();
  await expect(guest.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  await openPeople(guest);
  await guest.getByRole("button", { name: "More options for Mona Host" }).click();
  await guest.getByRole("button", { name: "Block or report" }).click();
  // Without an account there is nothing to block with.
  await expect(guest.getByLabel(/^Also block/)).toHaveCount(0);
  await guest.getByRole("button", { name: "Send report" }).click();
  await expect(guest.getByText("Choose what is wrong.")).toBeVisible();
  await guest.getByLabel("Bullying or harassment").check();
  await guest.getByLabel(/^What happened/).fill(words);
  await guest.getByRole("button", { name: "Send report" }).click();
  await expect(guest.getByText(/Your report was sent to the Connect team/)).toBeVisible();

  // And the other way round: a guest is somebody without an account.
  await host.page.getByRole("button", { name: /^More options for Gus/ }).click();
  await host.page.getByRole("button", { name: "Report", exact: true }).click();
  await host.page.getByLabel("Something else").check();
  await host.page.getByRole("button", { name: "Send report" }).click();
  await expect(host.page.getByText(/Your report was sent to the Connect team/)).toBeVisible();

  // Nobody can report who was never there.
  const stranger = await person(browser, "Sly Stranger");
  const refused = await stranger.page.request.post(
    `/api/meetings/${link.split("/").at(-1)}/report`,
    {
      data: { who: "11111111-1111-4111-8111-111111111111", reason: "spam" },
      headers: { origin: new URL(link).origin },
    },
  );
  expect(refused.status()).toBe(403);

  if (info.project.name === "phone") return;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await joinFromInvite(page, await ownerInvitePath(testEmail("safetyowner")), "Orla Owner");
  await page.goto("/admin/reports");
  // Oldest first: with many open cases a new one is further on.
  for (let n = 2; n < 40 && !(await page.getByText(words).isVisible()); n++)
    await page.goto(`/admin/reports?page=${n}`);
  await expect(page.getByText(words)).toBeVisible();
  await expect(page.getByText("Guest, age not known").first()).toBeVisible();
  await expect(page.getByText(/^They met here: Meeting: /).first()).toBeVisible();
});

test("signing out another device ends the call and the whiteboard on it", async ({ browser }) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  const here = await person(browser, "Lola Laptop");
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const lost = await ctx.newPage();
  await signIn(lost, here.email);
  await expect(lost).toHaveURL(/\/home$/);
  await lost.goto("/boards");
  await lost.getByRole("button", { name: "New whiteboard" }).click();
  await expect(lost.getByText("Saved", { exact: false }).first()).toBeVisible();
  const second = await ctx.newPage();
  await second.goto("/home");
  await second.getByRole("button", { name: "New meeting" }).click();
  await second.getByRole("button", { name: "Start meeting" }).click();
  await expect(second.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  await here.page.goto("/settings/security");
  await here.page.getByRole("button", { name: "Sign out everywhere else" }).click();
  await expect(second.getByRole("heading", { name: "This device was signed out" })).toBeVisible();
  await lost.bringToFront();
  await expect(lost.getByRole("status").filter({ hasText: /signed out/i })).toBeVisible({
    timeout: 20_000,
  });
});

test("small ways to mislead: a name with lines, a forwarded invitation, someone else's versions", async ({
  browser,
}) => {
  const [owner, other] = [
    await person(browser, "Vera Versions"),
    await person(browser, "Wim Writer"),
  ];
  await other.page.goto("/settings/profile");
  await other.page
    .getByLabel(/name/i)
    .first()
    .evaluate((el) => {
      (el as HTMLInputElement).type = "hidden";
      (el as HTMLInputElement).value =
        "Connect:mailto:boss@school.example\r\n\r\nYour account is paused";
    });
  await other.page.getByRole("button", { name: /^Save/ }).first().click();
  await expect
    .poll(async () => (await sql(`SELECT name FROM "user" WHERE email = $1`, [other.email]))[0])
    .toEqual({ name: "Connect:mailto:boss@school.example Your account is paused" });

  const { url } = await makeClass(owner.page, "Latin");
  const since = Date.now() - 1000;
  const invited = testEmail("hidden");
  await invite(owner.page, url, invited);
  const mail = await latestEmail(invited, /Latin/, since);
  await other.page.goto(/https?:\S+\/classes\/invite\/\S+/.exec(mail.text)![0]);
  await other.page.getByRole("button", { name: "Accept and join" }).click();
  await expect(other.page.getByText(/sent to another email address/)).toBeVisible();
  await expect(other.page.getByText(invited)).toHaveCount(0);

  await owner.page.goto("/boards");
  await owner.page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(owner.page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const id = owner.page.url().split("/").at(-1)!;
  await sql(`UPDATE board SET "linkAccess" = 'edit' WHERE id = $1`, [id]);
  const save = (p: Page) =>
    p.request.post(`/api/boards/${id}/versions`, {
      // An empty Yjs document.
      data: Buffer.from([0, 0]),
      headers: {
        origin: new URL(owner.page.url()).origin,
        "content-type": "application/octet-stream",
      },
    });
  expect((await save(owner.page)).ok()).toBe(true);
  for (let i = 0; i < 52; i++) expect((await save(other.page)).ok()).toBe(true);
  const [kept] = await sql<{ mine: number; all: number }>(
    `SELECT count(*) FILTER (WHERE "createdById" = (SELECT "ownerId" FROM board WHERE id = $1))::int AS mine,
       count(*)::int AS all FROM board_version WHERE "boardId" = $1 AND kind <> 'auto'`,
    [id],
  );
  expect(kept).toEqual({ mine: 1, all: 51 });
});

test("a child cannot be their own parent, or try another birthday", async ({ browser }) => {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail("twelve");
  await signIn(page, email);
  const now = new Date();
  // Twelve since last month, or since December for January.
  const born = new Date(Date.UTC(now.getUTCFullYear() - 12, now.getUTCMonth() - 1, 1));
  await finishWelcome(page, "Tim Twelve", born.getUTCMonth() + 1, born.getUTCFullYear());
  const [name, domain] = email.split("@");
  await page.getByLabel(/parent|guardian/i).fill(`${name}+mum@${domain}`);
  await page.getByRole("button", { name: /^(Ask|Send)/ }).click();
  await expect(page.getByText(/guardian's own email address/)).toBeVisible();

  const again = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const kid = await again.newPage();
  const young = testEmail("eleven");
  await signIn(kid, young);
  await finishWelcome(kid, "Eli Eleven", 1, now.getUTCFullYear() - 9);
  await expect(kid).toHaveURL(/\/too-young$/);
  await signIn(kid, young);
  await finishWelcome(kid, "Eli Eleven", 1, 1985);
  await expect(kid).toHaveURL(/\/too-young$/);
  expect(await sql(`SELECT 1 FROM "user" WHERE email = $1`, [young])).toEqual([]);
});

test("a blocked teacher's school things arrive, their words do not, and their name stays put", async ({
  browser,
}) => {
  const teacher = await person(browser, "Theo Teacher");
  const pupil = await person(browser, "Pia Pupil", YOUNG);
  const { url, code } = await makeClass(teacher.page, "Drama");
  const classId = url.split("/").at(-1)!;
  await join(pupil.page, code);
  await expect(pupil.page.getByRole("heading", { level: 1, name: "Drama" })).toBeVisible();
  const [t] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [teacher.email]);
  const [p] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [pupil.email]);

  // The pupil's own weekly meeting, with the teacher invited by name.
  const own = "11111111-1111-4111-8111-" + Date.now().toString().padStart(12, "0");
  const ownCode = `${letters(3)}-${letters(4)}-${letters(3)}`;
  await sql(
    `INSERT INTO meeting (id, code, "hostId", title, kind, "startsAt", "durationMin", "timeZone", recurrence, "updatedAt")
     VALUES ($1, $2, $3, 'Rehearsal', 'scheduled', now() - interval '5 minutes', 60, 'UTC', 'weekly', now())`,
    [own, ownCode, p!.id],
  );
  await sql(
    `INSERT INTO meeting_invite (id, "meetingId", email, "userId", "byName") VALUES ($1, $1, $2, $3, true)`,
    [own, teacher.email, t!.id],
  );

  await pupil.page.goto(`/report?who=${t!.id}`);
  await pupil.page.getByRole("button", { name: "Only block" }).click();
  await expect(pupil.page.getByText(/^Theo Teacher is blocked\./)).toBeFocused();
  await expect(pupil.page.getByRole("button", { name: "Send report" })).toHaveCount(0);

  // The door of the pupil's meeting stays shut, without a word to either.
  const post = (path: string, data: object) =>
    teacher.page.request.post(path, {
      data,
      headers: { origin: new URL(teacher.page.url()).origin },
    });
  const knock = await post(`/api/meetings/${ownCode}/enter`, {});
  expect(await knock.json()).toMatchObject({ kind: "waiting" });
  expect(await sql(`SELECT 1 FROM meeting_attendee WHERE "meetingId" = $1`, [own])).toEqual([]);
  expect(
    (await post(`/api/meetings/${ownCode}/notes`, { kind: "note", text: "hi" })).status(),
  ).toBe(404);
  expect((await teacher.page.goto(`/meetings/${own}`))!.status()).toBe(404);

  // A new name is not a way to write.
  await sql(`UPDATE "user" SET name = 'Answer me now' WHERE id = $1`, [t!.id]);
  for (const path of ["/report", "/settings/privacy"]) {
    await pupil.page.goto(path);
    await expect(pupil.page.getByText("Theo Teacher").first()).toBeVisible();
    await expect(pupil.page.getByText("Answer me now")).toHaveCount(0);
  }

  // Homework still arrives.
  await teacher.page.goto(`${url}/assignments/new`);
  await teacher.page.getByLabel("Title", { exact: true }).fill("Learn your lines");
  await teacher.page.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(
    teacher.page.getByRole("heading", { level: 2, name: "Learn your lines" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      sql(`SELECT body FROM notification WHERE "userId" = $1 AND type = 'assignment_new'`, [p!.id]),
    )
    .toEqual([{ body: null }]);

  // Thrown out of the class by the very person they want to report: still possible.
  const other = await person(browser, "Olga Other", YOUNG);
  await join(other.page, code);
  await expect(other.page.getByRole("heading", { level: 1, name: "Drama" })).toBeVisible();
  await teacher.page.goto(`${url}/people`);
  await removeFromClass(teacher.page, "Olga Other");
  await expect(teacher.page.getByRole("button", { name: "Options for Olga Other" })).toHaveCount(0);
  await other.page.goto(`/report?who=${t!.id}`);
  await expect(other.page.getByRole("radio", { name: /^Answer me now/ })).toBeChecked();

  // Whoever leaves by themselves can come back, but asking and leaving does not undo a removal.
  await join(other.page, code);
  await expect(other.page.getByText(/^You asked to join\./)).toBeVisible();
  expect(await sql(`SELECT "left" FROM class_removal WHERE "classId" = $1`, [classId])).toEqual([
    { left: false },
  ]);
});

test("a list of people never leads to the wrong person, or to someone they never met", async ({
  browser,
}) => {
  const me = await person(browser, "Nia Nice");
  const [mine] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [me.email]);
  const tag = Date.now().toString(36);
  const { url } = await makeClass(me.page, "Choir");
  const classId = url.split("/").at(-1)!;
  const mate = async (name: string, inClass: boolean) => {
    const id = `${tag}${name.replace(/\W/g, "")}`.toLowerCase();
    await sql(
      `INSERT INTO "user" (id, name, email, "emailVerified", status, "onboardedAt", "updatedAt")
       VALUES ($1, $2, $3, true, 'active', now(), now())`,
      [id, name, `${id}@example.com`],
    );
    if (inClass)
      await sql(
        `INSERT INTO class_member (id, "classId", "userId", role) VALUES ($1, $2, $1, 'student')`,
        [id, classId],
      );
    return id;
  };
  for (let i = 0; i < 9; i++) await mate(`Mate ${i}`, true);

  await me.page.goto("/report");
  await me.page.getByRole("radio", { name: /^Mate 0/ }).check();
  await me.page.getByLabel("Spam or scams").check();
  await me.page.getByLabel("Find by name").fill("Mate 7");
  await me.page.getByLabel("Find by name").press("Enter");
  await expect(me.page.getByRole("radio", { name: /^Mate 7/ })).toBeVisible();
  expect(await sql(`SELECT 1 FROM user_report WHERE "reporterId" = $1`, [mine!.id])).toEqual([]);
  await me.page.getByRole("radio", { name: /^Mate 7/ }).check();
  await me.page.getByRole("button", { name: "Send report" }).click();
  await expect(me.page.getByText(/^Thank you\. Your report about Mate 7 was sent/)).toBeFocused();
  // Their own class: staff are told who chose the name of the place.
  expect(await sql(`SELECT place FROM user_report WHERE "reporterId" = $1`, [mine!.id])).toEqual([
    { place: "Class: Choir (the person who reports chose this title)" },
  ]);

  // The same link used every week: only people who were there on the same day.
  const host = await mate("Harry Hours", false);
  const [same, earlier] = [await mate("Sam Sameday", false), await mate("Tom Tutored", false)];
  await sql(
    `INSERT INTO meeting (id, code, "hostId", title, kind, "durationMin", "timeZone", recurrence, "updatedAt")
     VALUES ($1, $2, $1, 'Office hours', 'scheduled', 60, 'UTC', 'weekly', now())`,
    [host, `${letters(3)}-${letters(4)}-${letters(3)}`],
  );
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
  for (const [who, when] of [
    [mine!.id, day(1)],
    [same, day(1)],
    [host, day(1)],
    [earlier, day(8)],
  ])
    await sql(`INSERT INTO meeting_visit ("meetingId", "userId", day) VALUES ($1, $2, $3)`, [
      host,
      who,
      when,
    ]);
  await me.page.goto("/report");
  await me.page.getByLabel("Find by name").fill("Office hours");
  await expect(me.page.getByRole("radio", { name: /^Sam Sameday/ })).toBeVisible();
  await expect(me.page.getByRole("radio", { name: /^Harry Hours/ })).toBeVisible();
  await expect(me.page.getByRole("radio", { name: /^Tom Tutored/ })).toHaveCount(0);

  // A co-teacher who is removed no longer draws in front of the class.
  const co = await person(browser, "Cass Coteacher");
  const [c] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [co.email]);
  await sql(
    `INSERT INTO class_member (id, "classId", "userId", role) VALUES ($1, $2, $1, 'coteacher')`,
    [c!.id, classId],
  );
  const board = `${tag}board00000`;
  await sql(
    `INSERT INTO board (id, "ownerId", title, "updatedAt") VALUES ($1, $2, 'Notes', now())`,
    [board, c!.id],
  );
  await sql(
    `INSERT INTO class_material (id, "classId", "authorId", kind, title, "boardId") VALUES ($1, $2, $3, 'board', 'Notes', $1)`,
    [board, classId, c!.id],
  );
  await me.page.goto(`${url}/people`);
  await removeFromClass(me.page, "Cass Coteacher");
  await expect(me.page.getByRole("button", { name: "Options for Cass Coteacher" })).toHaveCount(0);
  const [material] = await sql<{ id: string; ownerId: string }>(
    `SELECT b.id, b."ownerId" FROM class_material m JOIN board b ON b.id = m."boardId" WHERE m."classId" = $1`,
    [classId],
  );
  expect(material!.ownerId).toBe(mine!.id);
  expect(material!.id).not.toBe(board);
});

test("a host's list does not show who blocked them", async ({ browser }) => {
  const [adult, child] = [
    await person(browser, "Hank Host"),
    await person(browser, "Cora Child", YOUNG),
  ];
  const { url, code } = await makeClass(adult.page, "Judo");
  await join(child.page, code);
  await expect(child.page.getByRole("heading", { level: 1, name: "Judo" })).toBeVisible();
  await adult.page.goto("/meetings/new");
  await adult.page.getByLabel("Title").fill("Training");
  await adult.page
    .getByLabel("Date")
    .fill(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  await expect(async () => {
    await adult.page.getByLabel("Invite people").fill("");
    await adult.page.getByLabel("Invite people").fill("Cora");
    await adult.page.getByRole("option", { name: /Cora Child/ }).click({ timeout: 1000 });
  }).toPass();
  await adult.page.getByRole("button", { name: /^(Save|Schedule|Send inv)/ }).click();
  await expect(adult.page).toHaveURL(/saved=1/);
  const meeting = adult.page.url().split("?")[0]!;

  await child.page.goto(`${url}/people`);
  await child.page.getByRole("button", { name: "Options for Hank Host" }).click();
  await child.page.getByRole("link", { name: "Block or report" }).click();
  await child.page.getByRole("button", { name: "Only block" }).click();
  await expect(child.page.getByText(/^Hank Host is blocked\./)).toBeVisible();

  await adult.page.goto(`${meeting}/edit`);
  await adult.page.getByLabel("Title").fill("Why did you block me");
  await adult.page.getByRole("button", { name: /^(Save|Schedule|Send inv)/ }).click();
  await expect(adult.page).toHaveURL(/saved=[0-9]/);
  await expect(adult.page.getByText("Cora Child").first()).toBeVisible();
  for (const path of ["/home", "/meetings", "/notifications", "/report"]) {
    await child.page.goto(path);
    await expect(child.page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(child.page.getByText("Why did you block me")).toHaveCount(0);
  }
});
