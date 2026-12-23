/** Plain words for how far away something is. Pure, so pages and tests can share it. */

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

const dayKey = (d: Date, timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(d);

export function clock(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

/** "today", "tomorrow", "Friday" (within a week) or "Mon, Jan 4". */
export function dayWord(d: Date, now: Date, timeZone: string): string {
  const days = Math.round(
    (Date.parse(dayKey(d, timeZone)) - Date.parse(dayKey(now, timeZone))) / 86_400_000,
  );
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  const near = days > 1 && days < 7;
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    ...(near
      ? { weekday: "long" as const }
      : { weekday: "short" as const, month: "short" as const, day: "numeric" as const }),
  }).format(d);
}

/** "December 23, 2026", on the reader's own calendar. */
export function longDate(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "long" }).format(d);
}

/** "In 12 minutes", "Today at 3:00 PM", "Happening now, until 3:45 PM". */
export function startsText(start: Date, end: Date, now: Date, timeZone: string): string {
  if (start <= now && now < end) return `Happening now, until ${clock(end, timeZone)}`;
  if (now >= end) return `Ended at ${clock(end, timeZone)}`;
  const minutes = Math.ceil((start.getTime() - now.getTime()) / 60_000);
  if (minutes <= 60) return `In ${plural(minutes, "minute")}`;
  const day = dayWord(start, now, timeZone);
  return `${day[0]!.toUpperCase()}${day.slice(1)} at ${clock(start, timeZone)}`;
}

/** "Due today, 11:59 PM", "Was due yesterday". */
export function dueWords(at: Date, now: Date, timeZone: string): string {
  const day = dayWord(at, now, timeZone);
  return at < now ? `Was due ${day}` : `Due ${day}, ${clock(at, timeZone)}`;
}
