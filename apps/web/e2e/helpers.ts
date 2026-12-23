import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";

const OUTBOX = path.join(__dirname, "..", ".outbox", "emails.jsonl");

type Sent = { to: string; subject: string; text: string; at: string };

/** A unique address per test, so tests never share accounts. */
export function testEmail(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** A unique client IP per test, so rate limits (keyed by IP) do not leak between tests. */
export function randomIp(): string {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

/** Wait for the newest email to an address that matches, from the development outbox. */
export async function latestEmail(to: string, match: RegExp, after = 0): Promise<Sent> {
  let found: Sent | undefined;
  await expect
    .poll(
      async () => {
        const raw = await readFile(OUTBOX, "utf8").catch(() => "");
        const mails = raw
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line) as Sent)
          .filter((m) => m.to === to && match.test(m.subject) && Date.parse(m.at) >= after);
        found = mails.at(-1);
        return Boolean(found);
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  return found as Sent;
}

export async function latestCode(email: string, after = 0): Promise<string> {
  const mail = await latestEmail(email, /is your Connect code/, after);
  return /(\d{6})/.exec(mail.subject)?.[1] ?? "";
}

/** Email step plus code step. Leaves the page wherever the app sends the person next. */
export async function signIn(page: Page, email: string, database = databaseUrl()) {
  await forgetCodeEmails(email, database);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  const started = Date.now() - 1000;
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const code = await latestCode(email, started);
  await page.getByLabel("Digit 1").pressSequentially(code);
}

export async function finishWelcome(page: Page, name: string, month: number, year: number) {
  await expect(page.getByRole("heading", { name: "What should we call you?" })).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Month").selectOption(String(month));
  await page.getByLabel("Year").selectOption(String(year));
  await page.getByRole("button", { name: "Continue" }).click();
}

export function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    process.loadEnvFile(path.join(__dirname, "..", ".env.local"));
  } catch {
    // fall through
  }
  return process.env.DATABASE_URL ?? "";
}

/**
 * Forget the code emails sent to an address, so a test can sign in again at once instead of
 * waiting out the 30-second resend gap (SEC-07). Test setup only.
 */
export async function forgetCodeEmails(email: string, database = databaseUrl()) {
  const client = new Client({ connectionString: database });
  await client.connect();
  const hash = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  await client.query('DELETE FROM "rate_bucket" WHERE "key" LIKE $1', [`code:${hash}:%`]);
  await client.end();
}

/** One question to the database, for what no page shows. */
export async function sql<T = Record<string, unknown>>(
  query: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return (await client.query(query, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/** Sign out is in the account menu on computers and under More on phones. */
export async function signOut(page: Page) {
  const more = page.getByRole("button", { name: "More", exact: true });
  await ((await more.isVisible()) ? more : page.getByRole("button", { name: /account/i })).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
}

/** Something from the "More" menu of the call's toolbar. */
export async function callMenu(page: Page, name: string | RegExp) {
  const bar = page.getByRole("toolbar", { name: "Call controls" });
  await bar.getByRole("button", { name: "More", exact: false }).click();
  await bar.getByRole("button", { name }).last().click();
}

/** Opens People, also on a phone, where it is inside "More". */
export async function openPeople(page: Page) {
  const direct = page.getByRole("button", { name: /^People/ });
  if (await direct.isVisible()) await direct.click();
  else await callMenu(page, /^People/);
}

/** The host's settings for everyone, folded away in People. */
export async function meetingControls(page: Page) {
  await page.getByText("Meeting controls").click();
}

export async function endForEveryone(page: Page) {
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await page.getByRole("button", { name: "End meeting for everyone" }).click();
}

/** On the People page of a class: the menu beside the name, and the question that follows. */
export async function removeFromClass(page: Page, name: string) {
  await page.getByRole("button", { name: `Options for ${name}` }).click();
  await page.getByRole("button", { name: `Remove ${name}` }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
}
