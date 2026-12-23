/** What each kind of email is, how long it is worth sending, and what goes first. */
const HOUR = 3_600_000;

export const EMAIL_KINDS = {
  sign_in_code: { label: "Sign-in codes", hours: 0.16 },
  staff_code: { label: "Admin sign-in codes", hours: 0.16 },
  ops_alert: { label: "Alerts", hours: 24 },
  staff_invite: { label: "Admin invitations", hours: 24 },
  guardian: { label: "Parent approvals", hours: 72 },
  meeting_invite: { label: "Meeting invitations", hours: 48 },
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

const WAITS_MIN = [1, 3, 10, 30, 60];

/** Wait longer after each failure: 1, 3, 10, 30, then 60 minutes. */
export function retryAt(attempts: number, now: Date): Date {
  const min = WAITS_MIN[Math.min(attempts, WAITS_MIN.length) - 1] ?? WAITS_MIN[0]!;
  return new Date(now.getTime() + min * 60_000);
}

export type Failure = {
  /** address: this email can never arrive. later: try it again. server: nothing can go out now. */
  kind: "address" | "later" | "server";
  reason: string;
};

const FIXED = /^[A-Z]{3,20}$/;

/**
 * What a mail server error means. The reason is made from codes only: the server's own words often
 * repeat the address, which must not end up in logs.
 */
export function classifyFailure(error: unknown): Failure {
  const e = (error ?? {}) as { code?: unknown; responseCode?: unknown; response?: unknown };
  const code = typeof e.code === "string" && FIXED.test(e.code) ? e.code : "UNKNOWN";
  const status = typeof e.responseCode === "number" ? e.responseCode : null;
  const detail =
    typeof e.response === "string"
      ? (/\b[245]\.\d{1,3}\.\d{1,3}\b/.exec(e.response)?.[0] ?? "")
      : "";
  const reason = [code, status, detail].filter(Boolean).join(" ");
  // The provider's daily or hourly sending limit (Gmail answers 550 5.4.5): not the address.
  if (detail === "5.4.5" || detail === "4.7.0" || status === 421) return { kind: "server", reason };
  if (code === "EENVELOPE" || code === "EMESSAGE") {
    return { kind: status !== null && status >= 500 ? "address" : "later", reason };
  }
  // No connection, a refused sign-in, a timeout, or something we do not know.
  return { kind: "server", reason };
}
