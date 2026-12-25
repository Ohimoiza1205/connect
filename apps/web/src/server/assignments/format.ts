import { STATUS_TEXT, type WorkStatus } from "./rules";

/** "Due Mon, Dec 28, 11:59 PM CST" in the reader's time zone, or "No due date".
 * A list says it without the zone. */
export function dueText(dueAt: Date | null, timeZone: string, zone = true): string {
  if (!dueAt) return "No due date";
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(zone ? { timeZoneName: "short" } : {}),
  });
  return `Due ${f.format(dueAt)}`;
}

export function whenText(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(at);
}

/** Status words with a tone for the small status label. */
export function statusTone(
  s: WorkStatus,
  /** Work without points is not "missing" from a grade: it is only not done yet. */
  graded = true,
): { text: string; className: string } {
  if (s === "missing" && !graded) return { text: "Not done", className: "text-text-2" };
  const className =
    s === "missing" || s === "turned_in_late"
      ? "text-danger"
      : s === "returned" || s === "turned_in"
        ? "text-success"
        : "text-text-2";
  return { text: STATUS_TEXT[s], className };
}

/** 8.5 stays 8.5, 8 stays 8. */
export function gradeText(grade: number | null, points: number | null): string {
  if (grade === null) return "";
  return points ? `${grade}/${points}` : String(grade);
}
