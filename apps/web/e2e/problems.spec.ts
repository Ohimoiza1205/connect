import { expect } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import { databaseUrl, finishWelcome, randomIp, signIn, sql, testEmail } from "./helpers";
import { test } from "./test";

// Browser problems nobody would hear about otherwise (D-061).
databaseUrl();
test.describe.configure({ timeout: 120_000 });

type Row = { route: string; name: string; count: number; digest: string | null };
const reported = (since: Date) =>
  sql<Row>(
    `SELECT route, name, count, digest FROM error_count
     WHERE kind = 'browser' AND "lastAt" >= $1 ORDER BY route, name`,
    [since],
  );

test("a page that breaks in the browser is counted, without saying who or what", async ({
  page,
}) => {
  const began = new Date();
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await signIn(page, testEmail("breaks"));
  await finishWelcome(page, "Bea Breaks", 3, 1988);
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/meetings?secret=diary");
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/problems"));
  // An error in one of our own files, with words in it that nobody else should read.
  const file = await page.evaluate(() => {
    const src = [...document.scripts].find((s) => s.src.includes("/_next/static/chunks/"))!.src;
    const error = new RangeError("Dear diary, my name is Bea");
    error.stack = `RangeError: Dear diary\n    at x (${src.split("?")[0]}:1:234)`;
    setTimeout(() => {
      throw error;
    });
    return src.split("?")[0]!.split("/_next/static/")[1]!;
  });
  const request = await sent;
  const answer = await request.response();
  expect(answer!.status()).toBe(204);
  const headers = await request.allHeaders();
  expect(headers["cookie"]).toBeUndefined();
  expect(headers["referer"] ?? "").not.toContain("meetings");
  expect(request.postData()).not.toMatch(/diary|Bea/);
  expect(request.postDataJSON()).toMatchObject({ page: "/meetings", name: "RangeError" });
  await expect
    .poll(async () => (await reported(began)).filter((r) => r.name.startsWith("RangeError, ")))
    .toEqual([
      {
        route: "/meetings",
        name: expect.stringMatching(/, Chrome/),
        count: expect.any(Number),
        digest: `${file}:1:234`,
      },
    ]);
});

test("a call that cannot start and a whiteboard that never connects are told apart", async ({
  page,
}) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await signIn(page, testEmail("silent"));
  await finishWelcome(page, "Cy Lent", 3, 1988);
  await expect(page).toHaveURL(/\/home$/);
  // The network lets the pages through, but neither calls nor whiteboards. Common in offices.
  await page.context().route(/\/rtc/, (r) => r.abort());
  await page.context().routeWebSocket(/.*/, (ws) => ws.close());
  const told = (name: string) =>
    page.waitForRequest(
      (r) => r.url().endsWith("/api/problems") && r.postDataJSON().name === name,
      {
        timeout: 60_000,
      },
    );

  await page.getByRole("button", { name: "New meeting" }).click();
  const call = told("call_connect");
  await page.getByRole("button", { name: "Start meeting" }).click();
  expect((await call).postDataJSON()).toEqual({ page: "/m/[id]", name: "call_connect", at: null });

  await page.goto("/boards");
  const board = told("board_sync");
  await page.getByRole("button", { name: "New whiteboard" }).first().click();
  await expect(page).toHaveURL(/\/boards\/[\w-]+$/);
  expect((await board).postDataJSON()).toEqual({
    page: "/boards/[id]",
    name: "board_sync",
    at: null,
  });
});

test("reports are checked and limited, whoever sends them", async ({ request, baseURL }) => {
  const from = randomIp();
  const send = (data: unknown, headers: Record<string, string> = {}) =>
    request.post("/api/problems", {
      data: data as object,
      headers: { origin: baseURL!, "x-forwarded-for": from, "user-agent": "nobody", ...headers },
    });
  const began = new Date();
  // Counts are kept by the hour, so a run earlier in this hour is already in there.
  const counted = async (since: Date) =>
    (await reported(since)).filter((r) => r.route === "/people/[id]");
  const before = (await counted(new Date(new Date().setUTCMinutes(0, 0, 0))))[0]?.count ?? 0;
  expect((await send({}, { origin: "https://evil.example" })).status()).toBe(403);

  // Words, addresses and markup do not get in; nonsense gets the same answer as a good report.
  const bad = { page: "/people/ana@example.com", name: "Ana <b>is</b> ill", at: "ana.js:1:1" };
  for (let i = 0; i < 9; i++) expect((await send(bad)).status()).toBe(204);
  expect((await send({ page: 1 })).status()).toBe(204);
  expect((await send({ ...bad, page: "x".repeat(3000) })).status()).toBe(204);

  await send({ ...bad, page: "/people/last" }, { "user-agent": "Firefox/140.0" });
  await expect
    .poll(() => counted(began))
    // Nine came from one network, five count, and a sixth in another browser is the same problem.
    .toEqual([{ route: "/people/[id]", name: "Other, Other", count: before + 5, digest: null }]);
  expect(JSON.stringify(await reported(began))).not.toMatch(/ana|ill|<b>/);
});

test("the owner sees reports apart from our own errors", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "one browser is enough for Admin");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
  await joinFromInvite(page, await ownerInvitePath(testEmail("reports")), "Rhea Reports");
  await sql(
    `INSERT INTO error_count (id, hour, route, kind, name, count, "lastAt")
     VALUES (gen_random_uuid()::text, date_trunc('hour', now() AT TIME ZONE 'UTC'), '/m/[id]',
       'browser', 'call_connect, Safari 18', 3, now() AT TIME ZONE 'UTC')
     ON CONFLICT (hour, route, kind, name) DO UPDATE SET count = error_count.count + 3`,
  );
  await page.goto("/admin/operations");
  const list = page.getByRole("region", { name: "Reports" });
  await expect(list.getByText("A call did not connect (Safari 18)")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Pages that failed" }).getByText("Safari 18"),
  ).toHaveCount(0);
});
