/** What each kind of email is, how long it is worth sending, and what goes first. */
const HOUR = 3_600_000;

export const EMAIL_KINDS = {
  sign_in_code: { label: "Sign-in codes", hours: 0.16 },
  staff_code: { label: "Admin sign-in codes", hours: 0.16 },
  ops_alert: { label: "Alerts", hours: 24 },
  signup_invite: { label: "Invitations to Connect", hours: 72 },
  staff_invite: { label: "Admin invitations", hours: 24 },
  account_notice: { label: "Account notices", hours: 72 },
  feedback_answer: { label: "Answers to feedback", hours: 72 },
  guardian: { label: "Parent approvals", hours: 72 },
  meeting_invite: { label: "Meeting invitations", hours: 48 },
  meeting_waits: { label: "Someone is waiting in a meeting", hours: 1 },
  meeting_cancelled: { label: "Meeting cancellations", hours: 48 },
  class_invite: { label: "Class invitations", hours: 72 },
  notification: { label: "Notifications", hours: 24 },
  // A meeting reminder that arrives after the meeting started helps nobody.
  meeting_reminder: { label: "Meeting reminders", hours: 0.25 },
  signup: { label: "Sign-up news for Admin", hours: 24 },
} as const satisfies Record<string, { label: string; hours: number }>;

export type EmailKind = keyof typeof EMAIL_KINDS;

export const expiryOf = (kind: EmailKind, now: Date) =>
  new Date(now.getTime() + EMAIL_KINDS[kind].hours * HOUR);

/** Kept back from the daily limit for sign-in codes: without those, nobody gets in at all. */
export const CODES_RESERVE = 0.2;

/** How many of a day's emails anything but a sign-in code may use. */
export const queueLimit = (daily: number) => Math.floor(daily * (1 - CODES_RESERVE));

/** Email that keeps people safe or in their account. It still goes when ordinary email has to wait. */
export const NEEDED_KINDS: readonly EmailKind[] = [
  "guardian",
  "account_notice",
  "ops_alert",
  "staff_invite",
];

/** The daily limit for those: half of what is kept back. */
export const neededLimit = (daily: number) => Math.floor(daily * (1 - CODES_RESERVE / 2));

/**
 * How much of a day's ordinary email one person may cause. A teacher with a class of 30 can invite
 * them, set work and give it back on one day; nobody can use up everyone's.
 */
export const personShare = (daily: number | undefined) =>
  daily ? Math.max(10, Math.floor(queueLimit(daily) * 0.4)) : 600;

const WAITS_MIN = [1, 3, 10, 30, 60];

/** Wait longer after each failure: 1, 3, 10, 30, then 60 minutes. */
export function retryAt(attempts: number, now: Date): Date {
  const min = WAITS_MIN[Math.min(attempts, WAITS_MIN.length) - 1] ?? WAITS_MIN[0]!;
  return new Date(now.getTime() + min * 60_000);
}

/** Tries for an email the server keeps refusing for a reason of its own, such as a spam rule. */
const MAX_REFUSALS = 6;
/** Tries when the server took the email but never confirmed: it may have arrived each time. */
const MAX_UNCONFIRMED = 3;

export type Failure = {
  /**
   * address: this email can never arrive. later: try it again. server: nothing can go out now.
   * give_up: tried often enough.
   */
  kind: "address" | "later" | "server" | "give_up";
  reason: string;
};

const FIXED = /^[A-Z]{3,20}$/;

/**
 * What a mail server error means. The reason is made from codes only: the server's own words often
 * repeat the address, which must not end up in logs.
 */
export function classifyFailure(error: unknown, attempts = 1): Failure {
  const e = (error ?? {}) as {
    code?: unknown;
    responseCode?: unknown;
    response?: unknown;
    command?: unknown;
    message?: unknown;
  };
  const code = typeof e.code === "string" && FIXED.test(e.code) ? e.code : "UNKNOWN";
  const status = typeof e.responseCode === "number" ? e.responseCode : null;
  const detail =
    typeof e.response === "string"
      ? (/\b[245]\.\d{1,3}\.\d{1,3}\b/.exec(e.response)?.[0] ?? "")
      : "";
  const reason = [code, status, detail].filter(Boolean).join(" ");
  // The provider's daily or hourly sending limit (Gmail answers 550 5.4.5): not the address.
  if (detail === "5.4.5" || detail === "4.7.0" || status === 421) return { kind: "server", reason };
  // The connection was fine and then went quiet, possibly after the email was taken.
  if (code === "ETIMEDOUT" && e.message === "Timeout") {
    return { kind: attempts >= MAX_UNCONFIRMED ? "give_up" : "later", reason };
  }
  if (code === "EENVELOPE" || code === "EMESSAGE") {
    const refused = status !== null && status >= 500;
    if (refused && e.command === "RCPT TO") return { kind: "address", reason };
    // Our own sender was refused: every email would be, so keep them until it is put right.
    if (refused && e.command === "MAIL FROM") return { kind: "server", reason };
    return { kind: refused && attempts >= MAX_REFUSALS ? "give_up" : "later", reason };
  }
  // No connection, a refused sign-in, or something we do not know.
  return { kind: "server", reason };
}
