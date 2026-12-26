/**
 * What is counted about a call (D-100). Pure functions, so that what Admin shows is tested without a
 * call. Times and counts only.
 */

/** Someone who is back within this was never gone: a reload, a break, a move to a breakout room. */
export const BACK_WITHIN_MS = 90_000;
/** Someone who was seen this lately may only be missing from one answer of the video server. */
export const SURE_GONE_MS = 20_000;

export type Stay = {
  placeId: string;
  role: string;
  joinedAt: Date;
  leftAt: Date | null;
  device: string | null;
  lost: number;
  weakSec: number;
};

/** A connection that broke more than once, or was weak for a minute or longer in all. */
export const hadTrouble = (s: { lost: number; weakSec: number }) => s.lost >= 2 || s.weakSec >= 60;

/** Most people at the same time. Someone leaving as another comes does not make two. */
export function peakOf(stays: Pick<Stay, "joinedAt" | "leftAt">[]): number {
  const steps = stays
    .flatMap((s) => [
      [s.joinedAt.getTime(), 1] as const,
      [s.leftAt?.getTime() ?? Infinity, -1] as const,
    ])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0;
  let peak = 0;
  for (const [, step] of steps) peak = Math.max(peak, (now += step));
  return peak;
}

/** What a call comes to, from everyone's time in it. */
export function totalsOf(stays: Stay[], now: Date) {
  const byPlace = Map.groupBy(stays, (s) => s.placeId);
  const places = [...byPlace.values()];
  const first = (list: Stay[]) => Math.min(...list.map((s) => s.joinedAt.getTime()));
  const hosts = stays.filter((s) => s.role === "host");
  const others = stays.filter((s) => s.role !== "host");
  return {
    people: places.length,
    guests: places.filter((p) => p[0]!.role === "guest").length,
    phones: places.filter((p) => p.some((s) => s.device === "phone")).length,
    peak: peakOf(stays),
    personSec: Math.round(
      stays.reduce(
        (n, s) => n + Math.max(0, (s.leftAt ?? now).getTime() - s.joinedAt.getTime()),
        0,
      ) / 1000,
    ),
    hostWait:
      hosts.length === 0
        ? null
        : others.length === 0
          ? 0
          : Math.max(0, Math.round((first(hosts) - first(others)) / 1000)),
    troubled: places.filter((p) =>
      hadTrouble({
        lost: p.reduce((n, s) => n + s.lost, 0),
        weakSec: p.reduce((n, s) => n + s.weakSec, 0),
      }),
    ).length,
    lost: stays.reduce((n, s) => n + s.lost, 0),
  };
}

/**
 * When someone who is no longer there went. Nobody saw it, so it was halfway between the last look
 * and this one, and never more than half a minute after the last.
 */
export function goneAt(seenAt: Date, now: Date): Date {
  const gap = Math.max(0, now.getTime() - seenAt.getTime());
  return new Date(seenAt.getTime() + Math.min(30_000, gap / 2));
}

/** "computer", "phone" or "tablet", from the browser's name for itself. */
export function deviceOf(ua: string | null): string | null {
  if (!ua) return null;
  // An iPad says that it is a Mac, so it counts as a computer.
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  return /iPhone|Android|Mobile/i.test(ua) ? "phone" : "computer";
}
