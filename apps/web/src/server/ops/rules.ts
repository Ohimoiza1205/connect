import { problemText } from "@/lib/problem";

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
  /** The same problem reported by browsers in one hour. One network counts for at most 5 of them. */
  browserReportsPerHour: 6,
  /** For calls one network is enough: a school whose calls all fail is one network. */
  callReportsPerHour: 5,
  /** A backup is made every day. This leaves room for a late one. */
  backupHours: 30,
  /** Minutes the oldest waiting email may be late. Past this, something is wrong. */
  emailBehindMin: 20,
  /** New accounts in one hour, an unusual spike that may be automated sign-ups. */
  signupsPerHour: 200,
  /** Percent of the server's disk that is free: a warning, then urgent. */
  diskLow: 20,
  diskVeryLow: 10,
  /** Percent of the month's free video minutes that are used: a warning, then urgent. */
  minutesUsed: 60,
  minutesNearlyGone: 85,
  /** Days since the list of known viruses was made. A new one comes out almost every day. */
  virusListDays: 7,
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
  /** Problems that browsers reported, most first. Anyone can send a report. */
  browserReports: { route: string; what: string; count: number }[];
  /** Hours since the last good backup. Null where backups do not run. */
  backupAgeHours: number | null;
  /** The newest test restore did not work. */
  restoreFailed: boolean;
  /** Percent of the disk that is free. Null where nobody measures it. */
  diskFree: number | null;
  /** Whiteboards that the sync server holds in memory because saving them failed. Null: no answer. */
  boardsUnsaved: number | null;
  /** Video minutes this month, everybody's together. Null where they have no limit. */
  callMinutes: { used: number; limit: number } | null;
  /** Age of the virus scanner's list. Null without a scanner, or without an answer from it. */
  virusListDays: number | null;
};

/**
 * One problem in several browsers is one problem. Hours are not added up: a network counts for 5 in
 * each, so 5 before and 5 after the full hour would look like two networks.
 */
export function mostReported(
  rows: { hour: Date; route: string; name: string; count: number }[],
): Signals["browserReports"] {
  const hours = new Map<string, { route: string; what: string; count: number }>();
  for (const r of rows) {
    const what = r.name.split(", ")[0]!;
    const key = `${r.hour.getTime()}|${r.route}|${what}`;
    const seen = hours.get(key);
    if (seen) seen.count += r.count;
    else hours.set(key, { route: r.route, what, count: r.count });
  }
  const best = new Map<string, { route: string; what: string; count: number }>();
  for (const h of hours.values()) {
    const key = `${h.route}|${h.what}`;
    if ((best.get(key)?.count ?? 0) < h.count) best.set(key, h);
  }
  return [...best.values()].sort((a, b) => b.count - a.count);
}

export type AlertCandidate = {
  kind: string;
  key: string;
  severity: "warning" | "critical";
  message: string;
  /** Shown in Admin only. */
  noEmail?: boolean;
};

export function evaluateRules(s: Signals): AlertCandidate[] {
  const out: AlertCandidate[] = [];
  if (s.staffFailures15m >= ALERT_RULES.staffFailures) {
    out.push({
      kind: "staff_sign_in_failures",
      key: "staff_sign_in_failures",
      severity: "critical",
      message: `${s.staffFailures15m} failed Admin sign-ins within 15 minutes.`,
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
      message: `${s.exports1h} data downloads within an hour.`,
    });
  }
  if (s.signups1h >= ALERT_RULES.signupsPerHour) {
    out.push({
      kind: "signup_spike",
      key: "signup_spike",
      severity: "warning",
      message: `${s.signups1h} new accounts within an hour.`,
    });
  }
  if (s.jobFailures1h >= ALERT_RULES.jobFailuresPerHour) {
    out.push({
      kind: "job_failures",
      key: "job_failures",
      severity: "warning",
      message: `Background jobs failed ${s.jobFailures1h} times within an hour.`,
    });
  }
  if (s.errors1h >= ALERT_RULES.errorsPerHour) {
    out.push({
      kind: "server_errors",
      key: "server_errors",
      severity: "warning",
      message: `${s.errors1h} pages or requests failed within an hour.`,
    });
  }
  for (const r of s.browserReports) {
    const enough = r.what.startsWith("call_")
      ? ALERT_RULES.callReportsPerHour
      : ALERT_RULES.browserReportsPerHour;
    if (r.count < enough) continue;
    const one = r.count < ALERT_RULES.browserReportsPerHour;
    out.push({
      kind: "browser_reports",
      key: `browser_reports${one ? "_one_place" : ""}:${r.route}:${r.what}`,
      noEmail: one,
      severity: "warning",
      message: `Browsers reported a problem ${r.count} times within an hour: ${problemText(r.what)}, on ${r.route}.${one ? " They may all come from one place: a school, or one person who tried again." : ""}`,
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
      message: "The weekly test restore of the backup is not working.",
    });
  }
  if (diskLow(s)) {
    const urgent = s.diskFree! < ALERT_RULES.diskVeryLow;
    out.push({
      // Two keys, so that it is emailed again when it becomes urgent.
      kind: "disk_low",
      key: urgent ? "disk_very_low" : "disk_low",
      severity: urgent ? "critical" : "warning",
      message: `Only ${s.diskFree}% of the server's disk is free. When it is full, Connect stops.`,
    });
  }
  if (s.boardsUnsaved) {
    out.push({
      kind: "boards_unsaved",
      key: "boards_unsaved",
      severity: "critical",
      message: `${s.boardsUnsaved === 1 ? "A whiteboard" : `${s.boardsUnsaved} whiteboards`} cannot be saved. Do not restart the sync server: what people drew is still in its memory, and it keeps trying.`,
    });
  }
  const minutes = minutesLevel(s);
  if (minutes) {
    out.push({
      kind: "call_minutes",
      key: minutes,
      severity: minutes === "call_minutes_85" ? "critical" : "warning",
      message: `About ${s.callMinutes!.used.toLocaleString("en-US")} of ${s.callMinutes!.limit.toLocaleString("en-US")} free video minutes are used this month. When they are gone, LiveKit can stop calls until next month.`,
    });
  }
  if (virusListOld(s)) {
    out.push({
      kind: "virus_list_old",
      key: "virus_list_old",
      severity: "warning",
      message: `The virus scanner's list is ${s.virusListDays} days old, so it misses new viruses.`,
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

const DISK_MARGIN = 3;
const diskLow = (s: Signals) => s.diskFree !== null && s.diskFree < ALERT_RULES.diskLow;

const virusListOld = (s: Signals) =>
  s.virusListDays !== null && s.virusListDays >= ALERT_RULES.virusListDays;

function minutesLevel(s: Signals): "call_minutes_60" | "call_minutes_85" | null {
  if (!s.callMinutes) return null;
  const percent = (s.callMinutes.used * 100) / s.callMinutes.limit;
  if (percent >= ALERT_RULES.minutesNearlyGone) return "call_minutes_85";
  return percent >= ALERT_RULES.minutesUsed ? "call_minutes_60" : null;
}

const emailTrouble = (s: Signals) =>
  s.email.failing || s.email.behindMin >= ALERT_RULES.emailBehindMin;

/**
 * Alerts about something that is broken until it works again. Staff cannot mark these as handled:
 * Admin would then say that all is well while it is not. They clear by themselves.
 */
export const clearsItself = (key: string) =>
  key.startsWith("service_down:") ||
  key === "email_failing" ||
  key === "backup_late" ||
  key.startsWith("disk_") ||
  key === "boards_unsaved" ||
  key.startsWith("call_minutes_") ||
  key === "virus_list_old" ||
  key === "restore_failed";

/** A handled alert stays quiet while the same thing goes on, but not for longer than this. */
const QUIET_HOURS = 6;
/** Seen this recently (the job runs every 5 minutes) means that it never stopped. */
const SAME_EPISODE_MIN = 12;

/**
 * Whether a matching alert is a repeat of one that staff already handled. The rules look back up to
 * an hour, so the same event keeps matching after someone dealt with it.
 */
export function alreadyHandled(
  last: { resolvedAt: Date | null; resolvedBy: string | null; lastAt: Date } | null,
  key: string,
  now: Date,
): boolean {
  if (!last?.resolvedAt || !last.resolvedBy || last.resolvedBy === "system") return false;
  // One sign-in is one event: once handled it is never news again.
  if (key.startsWith("staff_new_network:")) return true;
  return (
    now.getTime() - last.lastAt.getTime() < SAME_EPISODE_MIN * 60_000 &&
    now.getTime() - last.resolvedAt.getTime() < QUIET_HOURS * 3_600_000
  );
}

/** Open alerts that clear by themselves once the condition is gone. */
export function autoResolvable(key: string, s: Signals): boolean {
  if (key.startsWith("service_down:")) {
    return !s.servicesDown.some((d) => key === `service_down:${d.name}`);
  }
  if (key === "email_failing") return !emailTrouble(s);
  if (key === "backup_late") return !backupLate(s);
  // Not measured is not solved, and a number going up and down around the line is not news.
  if (key.startsWith("disk_"))
    return (
      s.diskFree !== null &&
      s.diskFree >=
        (key === "disk_low" ? ALERT_RULES.diskLow : ALERT_RULES.diskVeryLow) + DISK_MARGIN
    );
  if (key === "boards_unsaved") return s.boardsUnsaved === 0;
  if (key.startsWith("call_minutes_")) return minutesLevel(s) !== key;
  if (key === "virus_list_old") return s.virusListDays !== null && !virusListOld(s);
  if (key === "restore_failed") return !s.restoreFailed;
  if (key === "job_failures") return s.jobFailures1h < ALERT_RULES.jobFailuresPerHour;
  if (key === "server_errors") return s.errors1h < ALERT_RULES.errorsPerHour;
  // What may be an attack waits for a person, even after it stopped.
  return false;
}
