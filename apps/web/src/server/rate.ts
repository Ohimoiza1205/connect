import "server-only";
import { createHmac } from "node:crypto";
import { accountsEnv } from "@/lib/env";
import { db } from "./db";
import { limitNetwork } from "./ip";

/**
 * Limits that must hold across restarts, parallel requests and several server processes (SEC-03):
 * sign-in codes, passcodes, authenticator tries, emails to other people and other costly work.
 *
 * One statement counts and decides, so parallel requests cannot all read the same old number.
 * The try is counted before the work happens: callers must not roll it back. A window starts at
 * the first try and ends `seconds` later.
 */
export async function consume(key: string, max: number, seconds: number): Promise<boolean> {
  const rows = await db().$queryRaw<{ count: number }[]>`
    INSERT INTO "rate_bucket" ("key", "count", "expiresAt")
    VALUES (${key}, 1, now() AT TIME ZONE 'UTC' + make_interval(secs => ${seconds}::double precision))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "rate_bucket"."expiresAt" <= now() AT TIME ZONE 'UTC' THEN EXCLUDED."count"
        ELSE LEAST("rate_bucket"."count" + EXCLUDED."count", 1000000000)
      END,
      "expiresAt" = CASE
        WHEN "rate_bucket"."expiresAt" <= now() AT TIME ZONE 'UTC' THEN EXCLUDED."expiresAt"
        ELSE "rate_bucket"."expiresAt"
      END
    RETURNING "count"`;
  return (rows[0]?.count ?? max + 1) <= max;
}

/**
 * Take `amount` from an allowance, all or nothing. Unlike consume, a refusal changes nothing, so
 * asking for too much once does not use up what is left.
 */
export async function reserve(
  key: string,
  max: number,
  seconds: number,
  amount: number,
): Promise<boolean> {
  if (amount <= 0) return true;
  if (amount > max) return false;
  const rows = await db().$queryRaw<{ count: number }[]>`
    INSERT INTO "rate_bucket" ("key", "count", "expiresAt")
    VALUES (${key}, ${amount}::int, now() AT TIME ZONE 'UTC' + make_interval(secs => ${seconds}::double precision))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "rate_bucket"."expiresAt" <= now() AT TIME ZONE 'UTC' THEN EXCLUDED."count"
        ELSE "rate_bucket"."count" + EXCLUDED."count"
      END,
      "expiresAt" = CASE
        WHEN "rate_bucket"."expiresAt" <= now() AT TIME ZONE 'UTC' THEN EXCLUDED."expiresAt"
        ELSE "rate_bucket"."expiresAt"
      END
    WHERE "rate_bucket"."expiresAt" <= now() AT TIME ZONE 'UTC'
      OR "rate_bucket"."count" + EXCLUDED."count" <= ${max}::int
    RETURNING "count"`;
  return rows.length === 1;
}

/**
 * For work whose size is only known afterwards: ask whether anything is left, do it, then charge
 * what it was. The last piece of work may go over, the next one is refused.
 */
export async function hasLeft(key: string, max: number): Promise<boolean> {
  const row = await db().rateBucket.findUnique({ where: { key } });
  return !row || row.expiresAt <= new Date() || row.count < max;
}

export async function charge(key: string, seconds: number, amount: number): Promise<void> {
  if (amount > 0) await reserve(key, 1_000_000_000, seconds, amount);
}

/** Forget a counter, for example after the right code was given. */
export async function clearRate(key: string): Promise<void> {
  await db().rateBucket.deleteMany({ where: { key } });
}

/** A network address as it appears in a counter key: a keyed hash, never the address (PRIV-12). */
export function networkKey(ip: string | null): string {
  return createHmac("sha256", accountsEnv().BETTER_AUTH_SECRET)
    .update(`network:${ip ? limitNetwork(ip) : "local"}`)
    .digest("base64url")
    .slice(0, 22);
}
