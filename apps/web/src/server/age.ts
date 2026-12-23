/**
 * Age rules (D-012): 13 and over can use Connect; 12 needs a parent or guardian's approval;
 * under 12 cannot have an account and nothing is kept. Under 18 counts as a minor (ACC-12).
 */
export const MINIMUM_AGE = 12;
export const GUARDIAN_REQUIRED_BELOW = 13;
export const ADULT_AGE = 18;

export type AgeOutcome = "too_young" | "needs_guardian" | "ok";

/** Whole years between a date of birth and today, using calendar dates (no time zones). */
export function ageOn(
  birth: { y: number; m: number; d: number },
  today: { y: number; m: number; d: number },
): number {
  let age = today.y - birth.y;
  if (today.m < birth.m || (today.m === birth.m && today.d < birth.d)) age -= 1;
  return age;
}

/**
 * Age from birth month and year only (we do not ask for the day, to collect less). The birthday
 * is assumed to be the last day of that month, so the age is never overstated: someone is
 * counted as 12 only once the whole month in which they could turn 12 has passed.
 */
export function ageFromMonthYear(
  birth: { y: number; m: number },
  today: { y: number; m: number },
): number {
  return today.y - birth.y - (today.m > birth.m ? 0 : 1);
}

export function ageOutcome(age: number): AgeOutcome {
  if (age < MINIMUM_AGE) return "too_young";
  if (age < GUARDIAN_REQUIRED_BELOW) return "needs_guardian";
  return "ok";
}

/**
 * The status an account returns to when staff lift a pause. A child whose parent has not approved
 * them goes back to waiting: a pause must never work as an approval (D-012).
 */
export function restingStatus(
  u: {
    birthDate: Date | null;
    onboardedAt: Date | null;
    approvedByGuardian: boolean;
    guardianWithdrawnAt?: Date | null;
  },
  now = new Date(),
): "active" | "pending_guardian" {
  if (u.guardianWithdrawnAt) return "pending_guardian";
  if (!u.birthDate || !u.onboardedAt || u.approvedByGuardian) return "active";
  return needsGuardian(u.birthDate, now) ? "pending_guardian" : "active";
}

/** Whether someone born on this date is still too young to decide alone. */
export function needsGuardian(birthDate: Date, now = new Date()): boolean {
  const birth = { y: birthDate.getUTCFullYear(), m: birthDate.getUTCMonth() + 1 };
  return ageFromMonthYear(birth, todayUtc(now)) < GUARDIAN_REQUIRED_BELOW;
}

/** Parse "YYYY-MM-DD" into parts, rejecting impossible dates such as 2014-02-30. */
export function parseDateOnly(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return { y, m, d };
}

export function todayUtc(now = new Date()) {
  return { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1, d: now.getUTCDate() };
}
