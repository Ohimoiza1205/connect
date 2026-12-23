"use client";
import { useSyncExternalStore } from "react";

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
const CLOCK: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const subscribe = () => () => {};

/**
 * A time as the person looking reads clocks. The server does not know their time zone, so it sends
 * UTC, labelled, and the browser changes it. The exact UTC time stays in the tooltip.
 * `day` leaves the clock time out.
 */
export function When({ date, day }: { date: Date | null | undefined; day?: boolean }) {
  const local = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!date) return <span className="text-muted">Never</span>;
  const now = new Date();
  const format = (parts: Intl.DateTimeFormatOptions, timeZone?: string) =>
    new Intl.DateTimeFormat("en-GB", { ...parts, timeZone }).format(date);
  const dayParts: Intl.DateTimeFormatOptions = {
    ...DAY,
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  };
  const utc = `${format({ ...dayParts, ...CLOCK }, "UTC")} UTC`;
  // Today's times are clock times only, as a phone shows them.
  const today = local && !day && date.toDateString() === now.toDateString();
  const text = !local
    ? day
      ? format(dayParts, "UTC")
      : utc
    : format(today ? CLOCK : day ? dayParts : { ...dayParts, ...CLOCK });
  return (
    <time dateTime={date.toISOString()} title={utc} suppressHydrationWarning>
      {text}
    </time>
  );
}
