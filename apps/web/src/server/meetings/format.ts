import type { Recurrence } from "./time";

const REPEAT_TEXT: Record<Recurrence, string> = {
  none: "",
  daily: "every day",
  weekdays: "every weekday",
  weekly: "every week",
};

/** "Mon, Dec 28, 2026, 1:30 to 2:15 PM CST, every week", in the reader's time zone. */
export function describeWhen(
  start: Date,
  durationMin: number,
  timeZone: string,
  recurrence: Recurrence = "none",
): string {
  const end = new Date(start.getTime() + durationMin * 60_000);
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(start);
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
  const endText = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(end);
  const repeat = REPEAT_TEXT[recurrence];
  return `${day}, ${time.format(start)} to ${endText}${repeat ? `, ${repeat}` : ""}`;
}

export function repeatLabel(recurrence: Recurrence): string {
  return REPEAT_TEXT[recurrence] || "does not repeat";
}
