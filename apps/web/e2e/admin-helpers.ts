import { createHash, randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { codeForStep, base32Decode, stepAt } from "../src/server/totp";
import { databaseUrl, latestEmail } from "./helpers";

/**
 * An invitation straight in the database, as scripts/invite-owner.mjs does. Other roles can only
 * be created this way while Admin is owner-only (D-024); tests use them to prove roles still work.
 */
export async function ownerInvitePath(
  email: string,
  role = "owner",
  database = databaseUrl(),
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const client = new Client({ connectionString: database });
  await client.connect();
  await client.query(
    `INSERT INTO "staff_invite" (id, email, role, "tokenHash", "expiresAt")
     VALUES ($1, $2, $3, $4, now() + interval '72 hours')`,
    [
      `inv_${randomBytes(8).toString("hex")}`,
      email,
      role,
      createHash("sha256").update(token).digest("hex"),
    ],
  );
  await client.end();
  return `/admin/invite/${token}`;
}

export async function dbCount(sql: string, params: unknown[] = []): Promise<number> {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  const result = await client.query(sql, params);
  await client.end();
  return Number(result.rows[0]?.n ?? 0);
}

/**
 * Codes from a staff member's authenticator, never reusing a time step (the server refuses reuse).
 * Uses the current step or the next one, and waits for a new step when both are used.
 */
export class Authenticator {
  private last = -1;
  constructor(readonly secret: string) {}

  async code(): Promise<string> {
    for (;;) {
      const now = stepAt(Date.now());
      for (const step of [now, now + 1]) {
        if (step > this.last) {
          this.last = step;
          return codeForStep(base32Decode(this.secret), step);
        }
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

/** On an account page: open one of the things that can be done, unless it is open already. */
export async function openAct(page: Page, title: string) {
  const act = page.locator("details").filter({
    has: page.locator("summary").filter({ hasText: title }),
  });
  if ((await act.getAttribute("open")) === null) await act.locator("summary").click();
}

/** Open an invitation, set up the authenticator and land in Admin. */
export async function joinFromInvite(page: Page, invitePath: string, name: string) {
  await page.goto(invitePath);
  await expect(page.getByRole("heading", { name: "Join Connect Admin" })).toBeVisible();
  const secret = (await page.getByTestId("totp-secret").textContent())!.replace(/\s/g, "");
  const auth = new Authenticator(secret);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Authenticator code").fill(await auth.code());
  await page.getByRole("button", { name: "Finish setup" }).click();
  // Roles without the overview (support, trust and safety) land on People instead.
  await expect(page).toHaveURL(/\/admin(\/users)?$/);
  return auth;
}

export async function staffSignIn(page: Page, email: string, auth: Authenticator, base = "") {
  const started = Date.now();
  await page.goto(`${base}/admin/sign-in`);
  await page.getByLabel("Your Admin email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Two codes" })).toBeVisible();
  const mail = await latestEmail(email, /is your Connect Admin code/, started);
  await page.getByLabel("Code from the email").fill(/(\d{6})/.exec(mail.subject)![1]!);
  await page.getByLabel("Authenticator code").fill(await auth.code());
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function inviteLink(email: string, after: number): Promise<string> {
  const mail = await latestEmail(email, /invited to Connect Admin/, after);
  return new URL(/(https?:\/\/\S+\/admin\/invite\/\S+)/.exec(mail.text)![1]!).pathname;
}
