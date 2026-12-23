import "server-only";
import { normaliseEmail, sha256 } from "./crypto";
import { consume, networkKey } from "./rate";

/**
 * Limits for emailed sign-in codes (SEC-03, SEC-07). They are counted for each address together
 * with the network asking, so a stranger who knows someone's email uses up their own allowance and
 * not that person's. The totals for an address stop many networks flooding or guessing together:
 * at most 15 codes an hour with 5 tries each.
 */
export const CODE_GAP_SECONDS = 30;
export const CODES_PER_HOUR = 5;
export const CODES_PER_HOUR_TOTAL = 15;
export const TRIES_PER_TEN_MINUTES = 15;

/** Every counter about one address starts with this, so they can be erased with the account. */
export const codeKeyPrefix = (email: string) => `code:${sha256(normaliseEmail(email))}:`;

/** Whether to send a new code now. When false, the last emailed code keeps working. */
export async function maySendCode(
  email: string,
  ip: string | null,
  device: string | null = null,
): Promise<boolean> {
  const prefix = codeKeyPrefix(email);
  if (device) {
    // A browser this person signed in with before has its own allowance (known-device.ts).
    return (
      (await consume(`${prefix}gap:${device}`, 1, CODE_GAP_SECONDS)) &&
      (await consume(`${prefix}hour:${device}`, CODES_PER_HOUR, 3600))
    );
  }
  const net = networkKey(ip);
  return (
    (await consume(`${prefix}gap:${net}`, 1, CODE_GAP_SECONDS)) &&
    (await consume(`${prefix}hour:${net}`, CODES_PER_HOUR, 3600)) &&
    (await consume(`${prefix}total`, CODES_PER_HOUR_TOTAL, 3600))
  );
}

/** Whether this network may try another code for this address. */
export async function mayTryCode(
  email: string,
  ip: string | null,
  device: string | null = null,
): Promise<boolean> {
  return consume(
    `${codeKeyPrefix(email)}try:${device ?? networkKey(ip)}`,
    TRIES_PER_TEN_MINUTES,
    600,
  );
}
