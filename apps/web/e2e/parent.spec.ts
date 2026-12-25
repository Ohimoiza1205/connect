import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type Page } from "@playwright/test";
import { joinFromInvite, openAct, ownerInvitePath } from "./admin-helpers";
import { finishWelcome, latestEmail, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// A parent's permission for a 12-year-old: given, seen by both sides, taken back, given again
// (D-012, D-066).

// The clean-up runs only for whoever knows the secret.
if (!process.env.JOBS_SECRET) {
  try {
    process.loadEnvFile(path.join(__dirname, "..", ".env.local"));
  } catch {
    // CI sets it in the environment.
  }
}

const now = new Date();
const thisYear = now.getUTCFullYear();
const thisMonth = now.getUTCMonth() + 1;

async function noProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
}

async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  return ctx.newPage();
}

/** A 12-year-old who has just signed up and asked this address. */
async function child(browser: Browser, name: string, parent: string) {
  const email = testEmail("kid");
  const page = await visitor(browser);
  await signIn(page, email);
  await finishWelcome(page, name, thisMonth, thisYear - 13);
  await page.getByLabel("Parent or guardian's email").fill(parent);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("heading", { name: /^Waiting for your parent/ })).toBeVisible();
  const [row] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [email]);
  return { page, email, id: row!.id };
}

async function questionFor(parent: string, after = 0): Promise<string> {
  const mail = await latestEmail(parent, /^Your permission is needed/, after);
  return /http\S+\/guardian\/\S+/.exec(mail.text)![0];
}

async function openParentPage(page: Page, parent: string) {
  await page.goto("/parent");
  await page.getByLabel("Your email address").fill(parent);
  const asked = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText(/a link is on its way/)).toBeVisible();
  const mail = await latestEmail(parent, /^Your link to the parent page/, asked);
  const link = /http\S+\/parent\/\S+/.exec(mail.text)![0];
  await page.goto(link);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page).toHaveURL(/\/parent$/);
  return link;
}

const status = async (id: string) =>
  (await sql<{ status: string }>(`SELECT status FROM "user" WHERE id = $1`, [id]))[0]?.status;

test("a parent sees that the account is on and its classes, and takes permission back", async ({
  browser,
}) => {
  test.slow();
  const parent = testEmail("mum");
  const kid = await child(browser, "Kemi Ade", parent);
  const mum = await visitor(browser);
  await mum.goto(await questionFor(parent));
  await expect(mum.getByRole("heading", { name: "May Kemi Ade use Connect?" })).toBeVisible();
  await expect(mum.getByText(kid.email).first()).toBeVisible();
  await noProblems(mum);
  await mum.getByRole("button", { name: "Yes, I am their parent or guardian" }).click();
  await expect(mum.getByRole("heading", { name: "Thank you, your answer is saved" })).toBeVisible();
  const confirmed = await latestEmail(parent, /^You gave permission/);
  expect(confirmed.text).toContain("/parent");
  const [asked] = await sql<{ agreedTo: string }>(
    `SELECT "agreedTo" FROM guardian_request WHERE "userId" = $1`,
    [kid.id],
  );
  expect(asked!.agreedTo).toMatch(/^terms [\d.]+.*, privacy [\d.]+/);

  // The page the child left open moves on by itself.
  await expect(kid.page).toHaveURL(/\/home$/, { timeout: 30_000 });

  const teacher = { email: testEmail("teacher") };
  const tess = await visitor(browser);
  await signIn(tess, teacher.email);
  await finishWelcome(tess, "Tess Teacher", 4, 1985);
  await expect(tess).toHaveURL(/\/home$/);
  await sql(
    `WITH c AS (INSERT INTO classroom (id, "ownerId", name, code, "updatedAt")
       SELECT $1, id, 'Secret garden', $1, now() FROM "user" WHERE email = $2 RETURNING id, "ownerId")
     INSERT INTO class_member (id, "classId", "userId", role)
       SELECT id || '-t', id, "ownerId", 'owner' FROM c UNION ALL SELECT id || '-k', id, $3, 'student' FROM c`,
    [`p${Date.now().toString(36)}`, teacher.email, kid.id],
  );

  await kid.page.goto("/settings/privacy");
  await expect(kid.page.getByText("They have not looked yet.")).toBeVisible();

  const link = await openParentPage(mum, parent);
  await expect(mum.getByRole("heading", { name: "Kemi Ade" })).toBeVisible();
  await expect(mum.getByText("Secret garden")).toBeVisible();
  await expect(mum.getByText("Tess Teacher")).toBeVisible();
  await noProblems(mum);
  await kid.page.reload();
  await expect(kid.page.getByText(/^They last looked on/)).toBeVisible();

  // The link worked once, and only in that browser.
  const other = await visitor(browser);
  await other.goto(link);
  await expect(other.getByRole("heading", { name: "This link no longer works" })).toBeVisible();
  await other.goto("/parent");
  await expect(other.getByLabel("Your email address")).toBeVisible();

  await mum.getByRole("button", { name: "Take back permission for Kemi Ade" }).click();
  await mum.getByRole("button", { name: "Take it back" }).click();
  await expect(mum.getByText(/^Closed\. It is deleted on/)).toBeVisible();
  expect(await status(kid.id)).toBe("pending_guardian");
  await kid.page.goto("/home");
  await expect(kid.page).toHaveURL(/\/sign-in/);
  await latestEmail(kid.email, /closed for now/);

  // Signing in again leads to an explanation, not to asking somebody else.
  await signIn(kid.page, kid.email);
  await expect(
    kid.page.getByRole("heading", { name: "Your account is closed for now" }),
  ).toBeVisible();
  await expect(kid.page.getByLabel("Parent or guardian's email")).toHaveCount(0);
  const api = await kid.page.request.get("/api/me/pulse");
  expect(api.status()).toBe(401);

  await mum.getByRole("button", { name: "Give permission again for Kemi Ade" }).click();
  await mum.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(mum.getByText("Secret garden")).toBeVisible();
  expect(await status(kid.id)).toBe("active");
  await kid.page.goto("/home");
  await expect(kid.page).toHaveURL(/\/home$/);
  await expect(kid.page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("someone else's child: the wrong person can say so, and deletes nothing", async ({
  browser,
}) => {
  const stranger = testEmail("stranger");
  const kid = await child(browser, "Tom Typo", stranger);
  const them = await visitor(browser);
  await them.goto(await questionFor(stranger));
  await them.getByRole("link", { name: "No", exact: true }).click();
  await them.getByRole("button", { name: "No, this is not my child" }).click();
  await expect(them.getByRole("heading", { name: "Thank you for telling us" })).toBeVisible();
  expect(await status(kid.id)).toBe("pending_guardian");

  await kid.page.goto("/waiting");
  await expect(
    kid.page.getByRole("heading", { name: "That was not the right address" }),
  ).toBeVisible();
  // Not the same person again, but someone else.
  const field = kid.page.getByLabel("Parent or guardian's email");
  await field.fill(stranger);
  await kid.page.getByRole("button", { name: "Send request" }).click();
  await expect(
    kid.page.getByText(/^The person with this address told us that they are not your parent/),
  ).toBeVisible();
  const dad = testEmail("dad");
  await field.fill(dad);
  await kid.page.getByRole("button", { name: "Send request" }).click();
  await expect(kid.page.getByText(`Sent to ${dad}.`)).toBeVisible();
  const first = await questionFor(dad);

  // A new question replaces the one before: an old link cannot answer against a newer one.
  await sql(`UPDATE guardian_request SET "createdAt" = "createdAt" - interval '1 minute'`);
  const since = Date.now() - 500;
  await field.fill(dad);
  await kid.page.getByRole("button", { name: "Send to another email" }).click();
  await expect(kid.page.getByText(`Sent to ${dad}.`)).toBeVisible();
  const second = await questionFor(dad, since);
  expect(second).not.toBe(first);
  await them.goto(first);
  await expect(them.getByRole("heading", { name: "This link no longer works" })).toBeVisible();

  // Yes and No pressed at the same time: one of them counts, not both.
  const [yes, no] = await Promise.all([visitor(browser), visitor(browser)]);
  await yes.goto(second);
  await no.goto(`${second}?answer=no`);
  await Promise.all([
    yes.getByRole("button", { name: "Yes, I am their parent or guardian" }).click(),
    no.getByRole("button", { name: "Yes, delete my child's account" }).click(),
  ]);
  await Promise.all(
    [yes, no].map((p) =>
      expect(p.getByRole("heading", { name: /^May|^Do you know/ })).toHaveCount(0),
    ),
  );
  const [answer] = await sql<{ decision: string }>(
    `SELECT decision FROM guardian_request WHERE "userId" = $1 AND decision IN ('approved', 'declined')`,
    [kid.id],
  );
  expect(await status(kid.id)).toBe(answer?.decision === "approved" ? "active" : undefined);
});

test("nobody else gets in: unknown addresses, other parents' children, a closed page", async ({
  browser,
}) => {
  test.slow();
  const parent = testEmail("guard");
  const kid = await child(browser, "Ada Afraid", parent);
  const adult = await visitor(browser);
  await adult.goto(await questionFor(parent));
  await adult.getByRole("button", { name: "Yes, I am their parent or guardian" }).click();
  await expect(adult.getByRole("heading", { name: /^Thank you/ })).toBeVisible();

  // The answer is the same for an address nobody knows, and it gets no email.
  const nobody = await visitor(browser);
  await nobody.goto("/parent");
  const unknown = testEmail("unknown");
  await nobody.getByLabel("Your email address").fill(unknown);
  await nobody.getByRole("button", { name: "Email me a link" }).click();
  await expect(nobody.getByText(/a link is on its way/)).toBeVisible();
  await expect
    .poll(async () => (await sql(`SELECT 1 FROM parent_access WHERE email = $1`, [unknown])).length)
    .toBe(0);

  // Someone else's parent, with the form of their own child changed to this one.
  const otherParent = testEmail("otherguard");
  const otherKid = await child(browser, "Ben Other", otherParent);
  const other = await visitor(browser);
  await other.goto(await questionFor(otherParent));
  await other.getByRole("button", { name: "Yes, I am their parent or guardian" }).click();
  await openParentPage(other, otherParent);
  const [mine] = await sql<{ id: string }>(
    `SELECT id FROM guardian_request WHERE "userId" = $1 AND decision = 'approved'`,
    [kid.id],
  );
  await other.route("**/parent", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const [own] = await sql<{ id: string }>(
      `SELECT id FROM guardian_request WHERE "userId" = $1 AND decision = 'approved'`,
      [otherKid.id],
    );
    await route.continue({
      postData: (request.postData() ?? "").replaceAll(own!.id, mine!.id),
    });
  });
  await other.getByRole("button", { name: "Take back permission for Ben Other" }).click();
  await other.getByRole("button", { name: "Take it back" }).click();
  await other.waitForTimeout(1500);
  expect(await status(kid.id)).toBe("active");

  // A child who is afraid of the parent: staff close the page, and it closes at once.
  await openParentPage(adult, parent);
  await expect(adult.getByRole("heading", { name: "Ada Afraid" })).toBeVisible();
  const admin = await visitor(browser);
  await joinFromInvite(admin, await ownerInvitePath(testEmail("owner")), "Olu Owner");
  await admin.goto(`/admin/users/${kid.id}`);
  await openAct(admin, "Close the parent page");
  await admin.locator("#reason-parent").fill("The child asked for help");
  await admin.getByRole("button", { name: "Close it" }).click();
  await expect(admin.getByText("Open the parent page again")).toBeVisible();
  // The dialog of a page that was still open changes nothing.
  await adult.getByRole("button", { name: "Take back permission for Ada Afraid" }).click();
  await adult.getByRole("button", { name: "Take it back" }).click();
  await expect(adult.getByText("There is no child here now.", { exact: false })).toBeVisible();
  expect(await status(kid.id)).toBe("active");
});

/** A child in use for months, whose parent said yes, without the clicks. */
async function approvedChild(browser: Browser, name: string, parent: string) {
  const page = await visitor(browser);
  const email = testEmail("kid");
  await signIn(page, email);
  await finishWelcome(page, name, 1, 1990);
  await expect(page).toHaveURL(/\/home$/);
  const [row] = await sql<{ id: string }>(
    `UPDATE "user" SET "birthDate" = (now() - interval '12 years 6 months')::date, "isMinor" = true,
       "createdAt" = now() - interval '200 days' WHERE email = $1 RETURNING id`,
    [email],
  );
  await sql(
    `INSERT INTO guardian_request (id, "userId", "guardianEmail", "tokenHash", "expiresAt", decision, "decidedAt", "agreedTo")
     VALUES ($1 || '-yes', $1, $2, $1, now(), 'approved', now() - interval '199 days', 'terms 0.1')`,
    [row!.id, parent],
  );
  return { page, email, id: row!.id };
}

test("two answers at once do not doom an account, and a mistaken one can be undone", async ({
  browser,
}) => {
  test.slow();
  const parent = testEmail("two");
  const kid = await approvedChild(browser, "Tia Two", parent);
  const mum = await visitor(browser);
  await openParentPage(mum, parent);
  const tab = await mum.context().newPage();
  await tab.goto("/parent");
  await mum.getByRole("button", { name: /^Take back permission/ }).click();
  await tab.getByRole("button", { name: /^This is not my child/ }).click();
  await Promise.all([
    mum.getByRole("button", { name: "Take it back" }).click(),
    tab.getByRole("button", { name: "Not my child", exact: true }).click(),
  ]);
  await expect(mum.getByRole("dialog")).toHaveCount(0);
  await expect(tab.getByRole("dialog")).toHaveCount(0);
  const [now] = await sql<{ gone: boolean; decision: string }>(
    `SELECT u."guardianWithdrawnAt" IS NOT NULL AS gone, g.decision
     FROM "user" u JOIN guardian_request g ON g."userId" = u.id WHERE u.id = $1`,
    [kid.id],
  );
  expect(now!.gone).toBe(now!.decision === "approved");

  // Whichever it was, the parent can undo it on the page they see now.
  await mum.goto("/parent");
  await mum
    .getByRole("button", { name: /^(Give permission again|This is my child after all)/ })
    .click();
  await mum.getByRole("button", { name: /^Yes/ }).click();
  await expect(mum.getByRole("button", { name: /^Take back permission/ })).toBeVisible();
  expect(await status(kid.id)).toBe("active");

  // Said by mistake: the child hears why, and it can be taken back too.
  await mum.getByRole("button", { name: /^This is not my child/ }).click();
  await mum.getByRole("button", { name: "Not my child", exact: true }).click();
  await expect(mum.getByText(/^You said that this is not your child/)).toBeVisible();
  await latestEmail(kid.email, /^We need to ask a parent again/);
  await signIn(kid.page, kid.email);
  await expect(
    kid.page.getByRole("heading", { name: "That was not the right address" }),
  ).toBeVisible();
  await expect(
    kid.page.getByText(/^If nobody says yes, your account is deleted after/),
  ).toBeVisible();

  // Another wrong address that says "delete it" closes the account, and does not erase it at once.
  const wrong = testEmail("wrong");
  await kid.page.getByLabel("Parent or guardian's email").fill(wrong);
  await kid.page.getByRole("button", { name: "Send request" }).click();
  await expect(kid.page.getByText(`Sent to ${wrong}.`)).toBeVisible();
  const them = await visitor(browser);
  await them.goto(`${await questionFor(wrong)}?answer=no`);
  await them.getByRole("button", { name: "Yes, delete my child's account" }).click();
  await expect(them.getByRole("heading", { name: "Your answer is saved" })).toBeVisible();
  const tick = () =>
    them.request.post("/api/jobs/tick", {
      headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
    });
  expect((await tick()).ok()).toBe(true);
  expect(await status(kid.id)).toBe("pending_guardian");
  await kid.page.goto("/waiting");
  await expect(
    kid.page.getByRole("heading", { name: "Your account is closed for now" }),
  ).toBeVisible();

  // The child writes to us: staff stop it and ask for another parent.
  const admin = await visitor(browser);
  await joinFromInvite(admin, await ownerInvitePath(testEmail("owner")), "Olu Owner");
  await admin.goto(`/admin/users/${kid.id}`);
  await openAct(admin, "Ask for another parent");
  await admin.locator("#reason-replace").fill("A wrong address answered");
  await admin.getByRole("button", { name: "Ask for another parent" }).click();
  await expect(admin.getByText(/^Took back permission\. Erased on/)).toHaveCount(0);
  await sql(`UPDATE "user" SET "updatedAt" = now() - interval '9 days' WHERE id = $1`, [kid.id]);
  expect((await tick()).ok()).toBe(true);
  await signIn(kid.page, kid.email);
  await expect(
    kid.page.getByRole("heading", { name: "We need to ask another parent" }),
  ).toBeVisible();

  // Turning 13 while waiting ends the waiting.
  await sql(
    `UPDATE "user" SET "birthDate" = (now() - interval '13 years 2 months')::date WHERE id = $1`,
    [kid.id],
  );
  await kid.page.goto("/waiting");
  await expect(kid.page).toHaveURL(/\/home$/);
});

test("a friend of the same age cannot say yes", async ({ browser }) => {
  const friend = await approvedChild(browser, "Finn Friend", testEmail("friendsmum"));
  const kid = await child(browser, "Nora New", friend.email);
  const link = await questionFor(friend.email);
  await friend.page.goto(link);
  await expect(friend.page.getByRole("heading", { name: "This needs an adult" })).toBeVisible();
  expect(await status(kid.id)).toBe("pending_guardian");
});

test("time: a week to change one's mind, then erased; and a late question is not cut off", async ({
  browser,
}) => {
  const make = async (name: string, more: string) => {
    const id = `sweep-${name}-${Date.now()}`;
    await sql(
      `INSERT INTO "user" (id, email, name, status, "birthDate", "isMinor", "createdAt", "updatedAt", "onboardedAt", "guardianWithdrawnAt")
       SELECT $1::text, $1 || '@example.com', 'Sweep', 'pending_guardian', now() - interval '12 years 6 months', true,
         now() - interval '31 days', now(), now(), ${more}`,
      [id],
    );
    return id;
  };
  const request = (userId: string, days: number, decision: string | null) =>
    sql(
      `INSERT INTO guardian_request (id, "userId", "guardianEmail", "tokenHash", "expiresAt", decision, "decidedAt")
       VALUES ($1 || '-r', $1, 'p@example.com', $1, now() + make_interval(days => $2), $3, CASE WHEN $3::text IS NULL THEN NULL ELSE now() END)`,
      [userId, days, decision],
    );
  const due = await make("due", "now() - interval '8 days'");
  const fresh = await make("fresh", "now() - interval '6 days'");
  const never = await make("never", "NULL");
  const asked = await make("asked", "NULL");
  await request(asked, 5, null);
  const lapsed = await make("lapsed", "NULL");
  await request(lapsed, -1, null);
  const wrong = await make("wrong", "NULL");
  await request(wrong, 5, "not_parent");
  const declined = await make("declined", "NULL");
  await request(declined, 5, "declined");
  const page = await visitor(browser);
  const tick = await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
  });
  expect(tick.ok()).toBe(true);
  const left = await sql<{ id: string }>(`SELECT id FROM "user" WHERE id = ANY ($1) ORDER BY id`, [
    [due, fresh, never, asked, lapsed, wrong, declined],
  ]);
  expect(left.map((r) => r.id)).toEqual([asked, fresh, wrong].sort());
});
