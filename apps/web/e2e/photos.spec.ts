import { expect, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { joinFromInvite, openAct, ownerInvitePath } from "./admin-helpers";
import {
  databaseUrl,
  finishWelcome,
  latestEmail,
  randomIp,
  signIn,
  sql,
  testEmail,
} from "./helpers";
import { test } from "./test";

// Profile photos: who may have one and who may see it (D-092).
databaseUrl();
test.describe.configure({ timeout: 150_000 });

const picture = (color: string) =>
  sharp({ create: { width: 900, height: 600, channels: 3, background: color } })
    .jpeg()
    .toBuffer();

async function person(browser: Browser, name: string, year = 1985) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 3, year);
  await expect(page).toHaveURL(/\/home$/);
  const [row] = await sql<{ id: string }>('SELECT id FROM "user" WHERE email = $1', [email]);
  return { ctx, page, email, name, id: row!.id };
}

const upload = (page: Page, buffer: Buffer, name = "me.jpg", mimeType = "image/jpeg") =>
  page.evaluate(
    async ([data, name, type]) => {
      const bytes = Uint8Array.from(atob(data!), (c) => c.charCodeAt(0));
      const body = new FormData();
      body.set("file", new File([bytes], name!, { type }));
      const res = await fetch("/api/me/photo", { method: "POST", body });
      return res.status;
    },
    [buffer.toString("base64"), name, mimeType],
  );

/** The photo of someone that this person is given, if any. */
const seen = (page: Page, id: string) =>
  page.evaluate(async (id) => {
    const res = await fetch("/api/photos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    return ((await res.json()) as { photos: Record<string, string> }).photos[id] ?? null;
  }, id);

/** Two people in one conversation. */
async function talk(a: { page: Page }, b: { id: string; name: string }) {
  await a.page.goto("/messages/new");
  await a.page.getByLabel(/^Name/).fill(b.name);
  await a.page.getByRole("button", { name: `Message ${b.name}` }).click();
  await expect(a.page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
}

/** A class both are in, which is what lets them find each other. */
async function classmates(teacher: string, student: string) {
  const id = crypto.randomUUID();
  await sql(
    `INSERT INTO "classroom" (id, name, code, "ownerId", "updatedAt") VALUES ($1, 'Pottery', $2, $3, now())`,
    [id, id.slice(0, 7), teacher],
  );
  for (const [who, role] of [
    [teacher, "owner"],
    [student, "student"],
  ]) {
    await sql(
      `INSERT INTO "class_member" (id, "classId", "userId", role, state) VALUES ($1, $2, $3, $4, 'active')`,
      [crypto.randomUUID(), id, who, role],
    );
  }
}

test("an adult adds a photo, people they know see it, others do not", async ({ browser }) => {
  const anna = await person(browser, "Anna Photo");
  const ben = await person(browser, "Ben Friend");
  const eve = await person(browser, "Eve Stranger");

  await anna.page.goto("/settings/profile");
  await anna.page
    .getByLabel("Choose a photo")
    .setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: await picture("#c03010") });
  const dialog = anna.page.getByRole("dialog", { name: "Your photo" });
  await dialog.getByLabel("Zoom").focus();
  await anna.page.keyboard.press("ArrowRight");
  await dialog.getByRole("img", { name: /arrow keys/ }).press("ArrowLeft");
  await dialog.getByRole("button", { name: "Save photo" }).click();
  await expect(dialog).toBeHidden();
  await expect(anna.page.getByRole("button", { name: "Change photo" })).toBeVisible();
  await expect(anna.page.locator('main img[src^="/api/photos/"]').first()).toBeVisible();

  const photo = (await seen(anna.page, anna.id))!;
  expect(photo).toBeTruthy();
  // Nobody who has nothing to do with Anna is given it, however they ask.
  expect(await seen(eve.page, anna.id)).toBeNull();
  expect(await seen(ben.page, anna.id)).toBeNull();

  await classmates(anna.id, ben.id);
  expect(await seen(ben.page, anna.id)).toBe(photo);
  await talk(ben, anna);
  await ben.page.goto("/messages");
  await expect(ben.page.locator(`img[src="/api/photos/${photo}"]:visible`).first()).toBeVisible();
  const got = await ben.page.request.get(`/api/photos/${photo}`);
  expect(got.headers()["content-type"]).toBe("image/webp");
  expect(got.headers()["cache-control"]).toContain("private");
  const meta = await sharp(await got.body()).metadata();
  expect(meta).toMatchObject({ width: 256, height: 256 });

  // Signed out, even the exact address gives nothing.
  const anon = await browser.newContext();
  expect((await anon.request.get(`/api/photos/${photo}`)).status()).toBe(404);

  // Ben blocks Anna: Ben stops seeing Anna's photo, and Anna must not notice anything from Ben's.
  expect(await upload(ben.page, await picture("#1030c0"))).toBe(200);
  const bens = await seen(anna.page, ben.id);
  expect(bens).toBeTruthy();
  await sql('INSERT INTO "user_block" ("blockerId", "blockedId") VALUES ($1, $2)', [
    ben.id,
    anna.id,
  ]);
  expect(await seen(ben.page, anna.id)).toBeNull();
  expect(await seen(anna.page, ben.id)).toBe(bens);

  // Removed means gone, also at the old address.
  await anna.page.getByRole("button", { name: "Remove photo" }).click();
  await anna.page.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click();
  await expect(anna.page.getByRole("button", { name: "Add a photo" })).toBeVisible();
  expect((await ben.page.request.get(`/api/photos/${photo}`)).status()).toBe(404);
  await Promise.all([anna, ben, eve].map((p) => p.ctx.close()).concat(anon.close()));
});

test("nobody under 18 has a photo, and only pictures are taken", async ({ browser }) => {
  const kid = await person(browser, "Kim Young", new Date().getUTCFullYear() - 15);
  await kid.page.goto("/settings/profile");
  await expect(kid.page.getByText(kid.email).first()).toBeVisible();
  await expect(kid.page.getByRole("button", { name: /photo/i })).toHaveCount(0);
  expect(await upload(kid.page, await picture("#fff"))).toBe(403);
  // Even one that got into the database some other way is never shown.
  await sql('INSERT INTO "profile_photo" (id, "userId", data) VALUES ($1, $2, $3)', [
    `kid-${kid.id}`,
    kid.id,
    await picture("#fff"),
  ]);
  expect(await seen(kid.page, kid.id)).toBeNull();
  expect((await kid.page.request.get(`/api/photos/kid-${kid.id}`)).status()).toBe(404);

  const adult = await person(browser, "Olga Older");
  expect(await upload(adult.page, Buffer.from("%PDF-1.7 no"), "me.pdf", "application/pdf")).toBe(
    415,
  );
  const half = (await picture("#fff")).subarray(0, 300);
  expect(await upload(adult.page, half)).toBe(415);
  expect(await sql('SELECT 1 FROM "profile_photo" WHERE "userId" = $1', [adult.id])).toEqual([]);
  await Promise.all([kid.ctx.close(), adult.ctx.close()]);
});

test("people in a call see the photo instead of the letters", async ({ browser }) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  const host = await person(browser, "Hana Host");
  const guest = await person(browser, "Gus Joins");
  expect(await upload(host.page, await picture("#107040"))).toBe(200);
  const photo = await seen(host.page, host.id);
  await host.page.goto("/home");
  await host.page.getByRole("button", { name: "New meeting" }).click();
  await expect(host.page).toHaveURL(/\/m\/[a-z-]+$/);
  await host.page.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.page.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  // Without a camera people are shown by their photo or their letters.
  await host.page.getByRole("button", { name: "Stop video" }).click();
  await guest.page.goto(host.page.url());
  await guest.page
    .getByRole("button", { name: /^(Join|Ask to join)/ })
    .first()
    .click();
  const admit = host.page.getByRole("button", { name: /^(Admit|Let in)/ }).first();
  const tile = guest.page.locator(`img[src="/api/photos/${photo}"]:visible`).first();
  await expect(async () => {
    if (await admit.isVisible()) await admit.click();
    await expect(tile).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 45_000 });
  await Promise.all([host.ctx.close(), guest.ctx.close()]);
});

test("staff take a photo away for good, and can allow one again", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "The same in Admin on every screen.");
  const pat = await person(browser, "Pat Picture");
  expect(await upload(pat.page, await picture("#702080"))).toBe(200);
  const photo = (await seen(pat.page, pat.id))!;

  // Not even other people's staff address works without being staff.
  const sneaky = await pat.page.request.get(`/admin/users/${pat.id}/photo`);
  expect(sneaky.headers()["content-type"] ?? "").not.toContain("image/");

  const admin = await browser.newPage({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  await joinFromInvite(admin, await ownerInvitePath(testEmail("staff")), "Sam Staff");
  await admin.goto(`/admin/users/${pat.id}`);
  await openAct(admin, "Remove their photo");
  await expect(admin.getByRole("img", { name: "The photo of Pat Picture" })).toBeVisible();
  const began = Date.now() - 1000;
  await admin.locator("#reason-photo").fill("Not a picture of a person");
  await admin.getByRole("button", { name: "Remove the photo" }).click();
  await expect(admin.getByText("The photo is gone", { exact: false })).toBeVisible();
  expect((await pat.page.request.get(`/api/photos/${photo}`)).status()).toBe(404);
  await latestEmail(pat.email, /photo on Connect was removed/, began);
  expect(await upload(pat.page, await picture("#702080"))).toBe(403);
  await pat.page.goto("/settings/profile");
  await expect(pat.page.getByText("Photos are turned off for your account.")).toBeVisible();

  await admin.reload();
  await openAct(admin, "Allow a photo again");
  await admin.locator("#reason-photo-again").fill("They wrote to us");
  await admin.getByRole("button", { name: "Allow a photo" }).click();
  await expect(admin.getByText("They can add a photo again.")).toBeVisible();
  expect(await upload(pat.page, await picture("#702080"))).toBe(200);
  await Promise.all([pat.ctx.close(), admin.close()]);
});
