import { readFile } from "node:fs/promises";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { expect } from "@playwright/test";
import { Client } from "pg";
import { databaseUrl, finishWelcome, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Phase 16: download my data, a policy change that must be accepted again, and erasure of a
// deleted account after its grace period.

function jobsSecret(): string {
  if (!process.env.JOBS_SECRET) {
    try {
      process.loadEnvFile(path.join(__dirname, "..", ".env.local"));
    } catch {
      // CI sets it in the environment.
    }
  }
  return process.env.JOBS_SECRET ?? "";
}

async function sql(query: string, params: unknown[]) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await client.query(query, params);
  } finally {
    await client.end();
  }
}

/** File names and contents of a ZIP, read through its central directory. */
function unzip(zip: Buffer): Map<string, Buffer> {
  const end = zip.length - 22;
  let p = zip.readUInt32LE(end + 16);
  const out = new Map<string, Buffer>();
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    const method = zip.readUInt16LE(p + 10);
    const size = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const start = local + 30 + zip.readUInt16LE(local + 26);
    const body = zip.subarray(start, start + size);
    out.set(name, method === 8 ? inflateRawSync(body) : Buffer.from(body));
    p += 46 + nameLen;
  }
  return out;
}

test("download my data, accept a changed policy, and erase a deleted account", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "one browser is enough for this flow");
  test.setTimeout(120_000);
  const email = testEmail("privacy");
  await signIn(page, email);
  await finishWelcome(page, "Pat Private", 5, 1988);
  await expect(page).toHaveURL(/\/home$/);
  const [{ id }] = (await sql('SELECT id FROM "user" WHERE email = $1', [email])).rows as {
    id: string;
  }[];

  // A board, so the archive has something to export.
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(page).toHaveURL(/\/boards\/[\w-]+$/);

  // Download my data: right after signing in, no second sign-in is needed.
  await page.goto("/settings/privacy");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^connect-data-\d{4}-\d\d-\d\d\.zip$/);
  const files = unzip(await readFile(await file.path()));
  expect([...files.keys()]).toEqual(
    expect.arrayContaining([
      "README.txt",
      "account.json",
      "meetings.json",
      "messages.json",
      "notes.json",
    ]),
  );
  const account = JSON.parse(files.get("account.json")!.toString("utf8")) as Record<
    string,
    unknown
  >;
  expect(account.email).toBe(email);
  expect(account.name).toBe("Pat Private");
  expect([...files.keys()].some((n) => n.startsWith("boards/") && n.endsWith(".excalidraw"))).toBe(
    true,
  );
  // A second download straight away is refused (one every 10 minutes).
  expect((await page.request.get("/api/account/export")).status()).toBe(429);
  // Nobody else can download it.
  const anon = await page.context().browser()!.newContext();
  expect((await anon.request.get(new URL("/api/account/export", page.url()).href)).status()).toBe(
    401,
  );
  await anon.close();

  // The privacy policy changed since they accepted it: they are asked before anything else.
  await sql(
    `UPDATE policy_acceptance SET version = '0.10 (draft)' WHERE "userId" = $1 AND policy = 'privacy'`,
    [id],
  );
  await page.goto("/home");
  await expect(page).toHaveURL(/\/policy-update$/);
  await expect(page.getByRole("heading", { name: "We updated our policies" })).toBeVisible();
  await expect(page.getByText(/Meetings can now keep notes/)).toBeVisible();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/settings/privacy");
  await expect(page).toHaveURL(/\/settings\/privacy$/);

  // Delete the account, then let the grace period pass: the jobs worker erases it.
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByLabel('Type "delete" to confirm').fill("delete");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("heading", { name: "Your account will be deleted" })).toBeVisible();
  await sql(`UPDATE "user" SET "deletionRequestedAt" = now() - interval '31 days' WHERE id = $1`, [
    id,
  ]);
  const secret = jobsSecret();
  test.skip(!secret, "JOBS_SECRET is not set");
  const tick = await page.request.post("/api/jobs/tick", {
    headers: { authorization: `Bearer ${secret}` },
  });
  expect(tick.status()).toBe(200);
  expect((await sql('SELECT id FROM "user" WHERE id = $1', [id])).rowCount).toBe(0);
  expect((await sql('SELECT id FROM board WHERE "ownerId" = $1', [id])).rowCount).toBe(0);
  const erased = await sql(
    `SELECT id FROM audit_event WHERE action = 'account_erased' AND "targetId" = $1`,
    [id],
  );
  expect(erased.rowCount).toBe(1);
});
