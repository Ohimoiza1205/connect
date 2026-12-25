import { repeatShort, repeatText } from "@/lib/repeat";
import { utcToZoned, type Recurrence } from "./time";

/**
 * "Mon, Dec 28, 2026, 1:30 to 2:15 PM CST, every week", in the reader's time zone. With `now`,
 * the year is left out when it is this year: on a page read today it says nothing. A short list
 * leaves out the zone.
 */
export function describeWhen(
  start: Date,
  durationMin: number,
  timeZone: string,
  recurrence: Recurrence = "none",
  now?: Date,
  zone = true,
): string {
  const end = new Date(start.getTime() + durationMin * 60_000);
  const yearOf = (d: Date) =>
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(d);
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(now && yearOf(now) === yearOf(start) ? {} : { year: "numeric" }),
  }).format(start);
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
  const endText = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    ...(zone ? { timeZoneName: "short" } : {}),
  }).format(end);
  const repeat = repeatText(recurrence, utcToZoned(start, timeZone).date);
  return `${day}, ${time.format(start)} to ${endText}${repeat ? `, ${repeat}` : ""}`;
}

/** "Mon, Dec 28, 1:30 PM": when something began, where its length is not known. */
export function describeStart(d: Date, timeZone: string, now?: Date): string {
  const yearOf = (x: Date) =>
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(x);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(now && yearOf(now) === yearOf(d) ? {} : { year: "numeric" }),
  }).format(d);
}

/** "Mon, Dec 28": a date to point at. */
export function describeDay(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function repeatLabel(recurrence: Recurrence): string {
  return repeatShort(recurrence) || "does not repeat";
}
