import { randomUUID } from "node:crypto";
import { expect, type Page, type Request } from "@playwright/test";
import { finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// One account cannot use up what everybody shares: email, video minutes, disk, attention (D-070).

test.beforeEach(({}, info) => {
  test.skip(info.project.name === "phone", "the same on every screen");
});

const isAction = (r: Request) => r.method() === "POST" && Boolean(r.headers()["next-action"]);

/** Presses something, and gives back a way to send exactly that again, as a script would. */
async function replayable(page: Page, press: () => Promise<void>) {
  const [sent] = await Promise.all([page.waitForRequest(isAction), press()]);
  const headers = await sent.allHeaders();
  for (const h of Object.keys(headers))
    if (h.startsWith(":") || h === "content-length") delete headers[h];
  const data = sent.postDataBuffer()!;
  await (await sent.response())?.finished();
  return async () => {
    const res = await page.request.post(sent.url(), { headers, data, maxRedirects: 0 });
    expect(res.status()).toBeLessThan(400);
  };
}

test("work turned in and given back again and again is news once", async ({ browser }) => {
  test.setTimeout(90_000);
  const [teacher, student] = await Promise.all(
    [
      ["shareteacher", "Tia Teacher"],
      ["sharestudent", "Sam Student"],
    ].map(async ([label, name]) => {
      const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
      const page = await ctx.newPage();
      const email = testEmail(label!);
      await signIn(page, email);
      await finishWelcome(page, name!, 3, 1985);
      await expect(page).toHaveURL(/\/home$/);
      const [u] = await sql<{ id: string }>(`SELECT id FROM "user" WHERE email = $1`, [email]);
      return { page, id: u!.id };
    }),
  );
  const [c, a] = [randomUUID(), randomUUID()];
  await sql(
    `INSERT INTO classroom (id, name, code, "ownerId", "updatedAt") VALUES ($1, 'Biology', $2, $3, now())`,
    [c, randomUUID().slice(0, 10), teacher!.id],
  );
  for (const [id, role] of [
    [teacher!.id, "owner"],
    [student!.id, "student"],
  ])
    await sql(
      `INSERT INTO class_member (id, "classId", "userId", role, state) VALUES ($1, $2, $3, $4, 'active')`,
      [randomUUID(), c, id, role],
    );
  await sql(
    `INSERT INTO assignment (id, "classId", "authorId", title, points, "publishedAt", "updatedAt") VALUES ($1, $2, $3, 'Roots', 10, now(), now())`,
    [a, c, teacher!.id],
  );
  const news = async (userId: string, type: string) =>
    (await sql(`SELECT id FROM notification WHERE "userId" = $1 AND type = $2`, [userId, type]))
      .length;

  await student!.page.goto(`/classes/${c}/assignments/${a}`, { waitUntil: "networkidle" });
  for (let i = 0; i < 3; i++) {
    await student!.page.getByRole("button", { name: /^(Turn in|Mark as done)/ }).click();
    const back = student!.page.getByRole("button", { name: /Take (it )?back/ });
    await expect(back).toBeVisible();
    if (i < 2) await back.click();
  }
  expect(await news(teacher!.id, "work_turned_in")).toBe(1);

  await teacher!.page.goto(`/classes/${c}/assignments/${a}/students/${student!.id}`, {
    waitUntil: "networkidle",
  });
  await teacher!.page.getByRole("textbox", { name: /^Grade/ }).fill("8");
  const again = await replayable(teacher!.page, () =>
    teacher!.page.getByRole("button", { name: "Return", exact: true }).click(),
  );
  await expect(teacher!.page.getByText(/^Returned .* with 8/)).toBeVisible();
  for (let i = 0; i < 3; i++) await again();
  expect(await news(student!.id, "work_returned")).toBe(1);
});

test("one network cannot send a hundred guests into a meeting", async ({
  browser,
  page,
  baseURL,
}) => {
  await signIn(page, testEmail("sharehost"));
  await finishWelcome(page, "Hana Host", 3, 1985);
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole("button", { name: "New meeting" }).click();
  await expect(page).toHaveURL(/\/m\//);
  const code = /\/m\/([^/?]+)/.exec(page.url())![1]!;
  const [m] = await sql<{ id: string }>(
    `UPDATE meeting SET lobby = 'nobody' WHERE code = $1 RETURNING id`,
    [code],
  );
  // One guest first, so that the counter for this network exists, then as if 39 more had come.
  const enter = async (ip: string) => {
    const guest = await browser.newContext({
      extraHTTPHeaders: { "x-forwarded-for": ip, origin: baseURL! },
    });
    const res = await guest.request.post(`/api/meetings/${code}/enter`, {
      data: { name: "Guest" },
    });
    const { kind } = (await res.json()) as { kind: string };
    await guest.close();
    return kind;
  };
  const ip = randomIp();
  expect(await enter(ip)).not.toBe("full");
  await sql(`UPDATE rate_bucket SET count = 40 WHERE key LIKE $1`, [`guests-net:${m!.id}:%`]);
  expect(await enter(ip)).toBe("full");
  // Everyone else still gets in.
  expect(await enter(randomIp())).not.toBe("full");
  // And so do more from there, once the host has let the first ones in.
  const admitted = await page.request.post(`/api/meetings/${code}/lobby`, {
    data: { attendeeId: "all", admit: true },
    headers: { origin: baseURL! },
  });
  expect(admitted.ok()).toBe(true);
  expect(await enter(ip)).not.toBe("full");
});
