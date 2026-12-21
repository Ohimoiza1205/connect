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

/** Open alerts that clear by themselves once the condition is gone. */
export function autoResolvable(key: string, s: Signals): boolean {
  if (key.startsWith("service_down:")) {
    return !s.servicesDown.some((d) => key === `service_down:${d.name}`);
  }
  return false;
}
