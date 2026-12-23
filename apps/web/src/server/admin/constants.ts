/** Staff session rules (ADM-AC-04): 8 hours absolute, 30 minutes idle. */
export const STAFF_SESSION_HOURS = 8;
export const STAFF_IDLE_MINUTES = 30;
export const STAFF_COOKIE = "connect_admin";
export const STAFF_CODE_MINUTES = 10;
export const STAFF_CODE_ATTEMPTS = 5;
/** Holds the random value that ties an emailed code to one browser. */
export const STAFF_BROWSER_COOKIE = "connect_admin_browser";
/** Staff code emails per address per hour: from one network, and from everywhere together. */
export const STAFF_CODES_PER_HOUR = 5;
export const STAFF_CODES_PER_HOUR_TOTAL = 30;
/** Wrong authenticator codes in an open session before it ends. */
export const STAFF_CONFIRM_TRIES = 5;
export const STAFF_INVITE_HOURS = 72;
export const TOTP_PURPOSE = "staff-totp";
/**
 * D-024: Connect Admin is for the owner alone. Inviting other staff is switched off. The role
 * system stays, and stays tested, so a later recorded decision can switch it back on.
 */
export const STAFF_INVITES_ENABLED = false;

/** Is a staff session still usable at this time? */
export function staffSessionLive(
  s: { expiresAt: Date; lastSeenAt: Date },
  now: Date = new Date(),
): boolean {
  if (s.expiresAt.getTime() <= now.getTime()) return false;
  return now.getTime() - s.lastSeenAt.getTime() < STAFF_IDLE_MINUTES * 60 * 1000;
}
