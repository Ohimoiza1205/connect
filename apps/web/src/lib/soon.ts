import { clock } from "./relative-time";

/** What is about to begin, without a word of what it is: a shared screen may show it (D-069). */
export type Soon = {
  /** The server's clock: the one on the device may be wrong by an hour. */
  now?: string;
  meetings: { code: string; start: string; end: string; host: boolean }[];
  /** The person's classes that are meeting and where they are expected. */
  classes: { code: string }[];
};

export const NOTHING_SOON: Soon = { meetings: [], classes: [] };

const MIN = 60_000;
const BEFORE = 10 * MIN;
const AFTER = 15 * MIN;
const USUAL = 5 * MIN;

export type SoonRow = {
  /** The sentence beside the button. */
  text: string;
  /** What the button says when it stands alone. */
  short: string;
  /** What it says when there is hardly any room. */
  action: "Join" | "Start" | "Choose";
  href: string;
};

const isNear = (m: Soon["meetings"][number], now: number) => {
  const start = Date.parse(m.start);
  return now >= start - BEFORE && now < Math.min(start + AFTER, Date.parse(m.end));
};

/** The one thing to show now, or nothing: from ten minutes before until a quarter of an hour after. */
export function soonRow(soon: Soon, now: Date, timeZone: string): SoonRow | null {
  const near = soon.meetings.filter((m) => isNear(m, now.getTime()));
  const count = near.length + soon.classes.length;
  if (count > 1)
    return { text: `${count} meetings now`, short: "Choose", action: "Choose", href: "/home" };
  const m = near[0];
  if (m) {
    const start = new Date(m.start);
    const time = clock(start, timeZone);
    const action = m.host ? "Start" : "Join";
    return {
      text: start > now ? `Meeting at ${time}` : `Meeting started at ${time}`,
      short: `${action} ${time}`,
      action,
      href: `/m/${m.code}`,
    };
  }
  const c = soon.classes[0];
  return c
    ? { text: "Your class is meeting", short: "Join class", action: "Join", href: `/m/${c.code}` }
    : null;
}

/** When to ask again: seldom, but every minute while something stands there. */
export function askAgainIn(soon: Soon, now: Date): number {
  const t = now.getTime();
  if (soon.classes.length > 0 || soon.meetings.some((m) => isNear(m, t))) return MIN;
  const next = soon.meetings.map((m) => Date.parse(m.start) - BEFORE - t).filter((ms) => ms > 0);
  return Math.max(1000, Math.min(USUAL, ...next));
}
