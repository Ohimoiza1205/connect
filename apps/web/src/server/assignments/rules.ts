/**
 * Assignment rules (ASG-02 to ASG-04, ASG-06), as pure functions so they are unit tested.
 * Times are compared as instants; due times are shown in each person's own time zone.
 */
export type SubmissionState = "draft" | "turned_in" | "returned";

export interface AssignmentFacts {
  dueAt: Date | null;
  allowLate: boolean;
  points: number | null;
}

export interface SubmissionFacts {
  state: SubmissionState;
  turnedInAt: Date | null;
  late: boolean;
  returnedAt: Date | null;
}

export type WorkStatus = "assigned" | "missing" | "turned_in" | "turned_in_late" | "returned";

export const STATUS_TEXT: Record<WorkStatus, string> = {
  assigned: "Assigned",
  missing: "Missing",
  turned_in: "Turned in",
  turned_in_late: "Turned in late",
  returned: "Returned",
};

/** What a student's work looks like to them and to the teacher. */
export function workStatus(a: AssignmentFacts, s: SubmissionFacts | null, now: Date): WorkStatus {
  if (s?.state === "returned") return "returned";
  if (s?.state === "turned_in") return s.late ? "turned_in_late" : "turned_in";
  if (a.dueAt && now > a.dueAt) return "missing";
  return "assigned";
}

/** How a teacher sorts work: what waits for them, what is missing, what may still come, done. */
export type WorkGroup = "to_grade" | "missing" | "waiting" | "returned";

export function groupOf(status: WorkStatus): WorkGroup {
  if (status === "turned_in" || status === "turned_in_late") return "to_grade";
  if (status === "missing" || status === "returned") return status;
  return "waiting";
}

/** A grade the student cannot see yet: never returned, or changed since it was. */
export function isDraftGrade(s: {
  state: string;
  grade: number | null;
  returnedGrade: number | null;
}): boolean {
  return s.grade !== null && (s.state !== "returned" || s.grade !== s.returnedGrade);
}

/** Whether work can be turned in now: before the due time, or later when late work is allowed. */
export function mayTurnIn(a: AssignmentFacts, now: Date): boolean {
  return !a.dueAt || now <= a.dueAt || a.allowLate;
}

/** Whether the student can take work back to change it (it must be possible to hand in again). */
export function mayUnsubmit(a: AssignmentFacts, s: SubmissionFacts | null, now: Date): boolean {
  if (!s || s.state === "draft") return false;
  return mayTurnIn(a, now);
}

export function isLate(a: AssignmentFacts, at: Date): boolean {
  return Boolean(a.dueAt && at > a.dueAt);
}

/**
 * A grade typed by a teacher: a number from 0 to the assignment's points, at most one decimal
 * place. Empty means "no grade yet". Returns an error message for anything else.
 */
export function parseGrade(
  input: string,
  points: number | null,
): { grade: number | null } | { error: string } {
  const v = input.trim().replace(",", ".");
  if (v === "") return { grade: null };
  if (points === null) return { error: "This assignment has no points, so it takes no grade." };
  if (!/^\d{1,4}(\.\d)?$/.test(v)) return { error: "Enter a number such as 8 or 8.5." };
  const n = Number(v);
  if (n > points) return { error: `The grade can be at most ${points}.` };
  return { grade: n };
}

/** Points must be a whole number from 1 to 1000, or empty for ungraded work. */
export function parsePoints(input: string): { points: number | null } | { error: string } {
  const v = input.trim();
  if (v === "") return { points: null };
  if (!/^\d{1,4}$/.test(v) || Number(v) < 1 || Number(v) > 1000) {
    return { error: "Points must be a whole number from 1 to 1000, or empty for no grade." };
  }
  return { points: Number(v) };
}

/** One CSV cell. Text that a spreadsheet would run as a formula is made inert. */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csv(rows: (string | number | null)[][]): string {
  // The mark at the start tells Excel that names are UTF-8, or "Ünal" turns into other letters.
  return "\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
