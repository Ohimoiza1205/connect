/**
 * Alert rules (SEC-42, ADM 3.8, D-038). Pure: the alerts job gathers the numbers, these rules
 * decide what is worth a person's attention. Thresholds are deliberately simple and can be tuned
 * once there is real traffic.
 */

export const ALERT_RULES = {
  /** Failed Admin sign-ins in 15 minutes. */
  staffFailures: 5,
  /** Data downloads by all users in one hour (a normal hour has a handful). */
  exportsPerHour: 20,
  /** Failed background job runs in one hour. */
  jobFailuresPerHour: 3,
  /** Unexpected server errors in one hour. */
  errorsPerHour: 15,
  /** A backup is made every day. This leaves room for a late one. */
  backupHours: 30,
  /** Minutes the oldest waiting email may be late. Past this, something is wrong. */
  emailBehindMin: 20,
  /** New accounts in one hour, an unusual spike that may be automated sign-ups. */
  signupsPerHour: 200,
} as const;

export type Signals = {
  staffFailures15m: number;
  exports1h: number;
  jobFailures1h: number;
  signups1h: number;
  /** Admin sign-ins from a network (truncated IP) that person has not used before. */
  newNetworkSignIns: { eventId: string; staffName: string; ipPrefix: string }[];
  /** Configured services that did not answer. */
  servicesDown: { name: string; label: string }[];
  /** Email waiting to go out, and whether the newest attempts failed. */
  email: { behindMin: number; failing: boolean; waiting: number };
  /** Pages and requests that failed unexpectedly. */
  errors1h: number;
  /** Hours since the last good backup. Null where backups do not run. */
  backupAgeHours: number | null;
  /** The newest test restore did not work. */
  restoreFailed: boolean;
};

export type AlertCandidate = {
  kind: string;
  key: string;
  severity: "warning" | "critical";
  message: string;
};

export function evaluateRules(s: Signals): AlertCandidate[] {
  const out: AlertCandidate[] = [];
  if (s.staffFailures15m >= ALERT_RULES.staffFailures) {
    out.push({
      kind: "staff_sign_in_failures",
      key: "staff_sign_in_failures",
      severity: "critical",
      message: `${s.staffFailures15m} failed Admin sign-ins in the last 15 minutes.`,
    });
  }
  for (const n of s.newNetworkSignIns) {
    out.push({
      kind: "staff_new_network",
      key: `staff_new_network:${n.eventId}`,
      severity: "warning",
      message: `${n.staffName} signed in to Admin from a new network (${n.ipPrefix}).`,
    });
  }
  if (s.exports1h >= ALERT_RULES.exportsPerHour) {
    out.push({
      kind: "mass_export",
      key: "mass_export",
      severity: "warning",
      message: `${s.exports1h} data downloads in the last hour.`,
    });
  }
  if (s.signups1h >= ALERT_RULES.signupsPerHour) {
    out.push({
      kind: "signup_spike",
      key: "signup_spike",
      severity: "warning",
      message: `${s.signups1h} new accounts in the last hour.`,
    });
  }
  if (s.jobFailures1h >= ALERT_RULES.jobFailuresPerHour) {
    out.push({
      kind: "job_failures",
      key: "job_failures",
      severity: "warning",
      message: `Background jobs failed ${s.jobFailures1h} times in the last hour.`,
    });
  }
  if (s.errors1h >= ALERT_RULES.errorsPerHour) {
    out.push({
      kind: "server_errors",
      key: "server_errors",
      severity: "warning",
      message: `${s.errors1h} pages or requests failed in the last hour.`,
    });
  }
  if (backupLate(s)) {
    out.push({
      kind: "backup_late",
      key: "backup_late",
      severity: "critical",
      message: `The last good backup is ${Math.round(s.backupAgeHours ?? 0)} hours old.`,
    });
  }
  if (s.restoreFailed) {
    out.push({
      kind: "restore_failed",
      key: "restore_failed",
      severity: "critical",
      message: "The newest backup could not be restored in the weekly test.",
    });
  }
  if (emailTrouble(s)) {
    out.push({
      kind: "email_failing",
      key: "email_failing",
      severity: "critical",
      message: s.email.failing
        ? "Email is not going out, so people may not be able to sign in."
        : `${s.email.waiting} emails are waiting, the oldest for ${s.email.behindMin} minutes.`,
    });
  }
  for (const d of s.servicesDown) {
    out.push({
      kind: "service_down",
      key: `service_down:${d.name}`,
      severity: "critical",
      message: `${d.label} is not answering.`,
    });
  }
  return out;
}

const backupLate = (s: Signals) =>
  s.backupAgeHours !== null && s.backupAgeHours >= ALERT_RULES.backupHours;

const emailTrouble = (s: Signals) =>
  s.email.failing || s.email.behindMin >= ALERT_RULES.emailBehindMin;

/** Open alerts that clear by themselves once the condition is gone. */
export function autoResolvable(key: string, s: Signals): boolean {
  if (key.startsWith("service_down:")) {
    return !s.servicesDown.some((d) => key === `service_down:${d.name}`);
  }
  if (key === "email_failing") return !emailTrouble(s);
  if (key === "backup_late") return !backupLate(s);
  if (key === "restore_failed") return !s.restoreFailed;
  return false;
}
