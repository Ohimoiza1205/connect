import { offsetMinutes } from "./time";

/**
 * A time zone as calendar files describe it (RFC 5545 3.6.5). Every file that names a zone has to
 * bring its rules along, so that no calendar app has to guess what the name means.
 */

const DAY = 86_400_000;
const WEEK = 7 * DAY;

type Change = { at: Date; from: number; to: number };

/** When the zone's clock changes between two moments, to the minute. */
function clockChanges(timeZone: string, from: Date, to: Date): Change[] {
  const out: Change[] = [];
  let a = from.getTime();
  let before = offsetMinutes(from, timeZone);
  for (let b = a + WEEK; b <= to.getTime() + WEEK; a = b, b += WEEK) {
    const after = offsetMinutes(new Date(b), timeZone);
    if (after === before) continue;
    let low = a;
    let high = b;
    while (high - low > 60_000) {
      const middle = low + Math.floor((high - low) / 120_000) * 60_000;
      if (offsetMinutes(new Date(middle), timeZone) === before) low = middle;
      else high = middle;
    }
    out.push({ at: new Date(Math.floor(high / 60_000) * 60_000), from: before, to: after });
    before = after;
  }
  return out;
}

const two = (n: number) => String(n).padStart(2, "0");
const offsetText = (min: number) =>
  `${min < 0 ? "-" : "+"}${two(Math.floor(Math.abs(min) / 60))}${two(Math.abs(min) % 60)}`;
/** The wall clock just before it changes, held in a date's UTC fields. */
const wall = (c: Change) => new Date(c.at.getTime() + c.from * 60_000);
const stamp = (d: Date) =>
  `${d.toISOString().slice(0, 10).replace(/-/g, "")}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}00`;

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** "The last Sunday of March", when that is what all of these have in common. */
function yearlyRule(changes: Change[]): string | null {
  const walls = changes.map(wall);
  const [first] = walls;
  if (!first || walls.length < 3) return null;
  const alike = walls.every(
    (w, i) =>
      w.getUTCFullYear() === first.getUTCFullYear() + i &&
      w.getUTCMonth() === first.getUTCMonth() &&
      w.getUTCDay() === first.getUTCDay() &&
      w.getUTCHours() === first.getUTCHours() &&
      w.getUTCMinutes() === first.getUTCMinutes(),
  );
  if (!alike) return null;
  const nth = (w: Date) => Math.ceil(w.getUTCDate() / 7);
  const isLast = (w: Date) => new Date(w.getTime() + 7 * DAY).getUTCMonth() !== first.getUTCMonth();
  const which = walls.every(isLast)
    ? -1
    : walls.every((w) => nth(w) === nth(first))
      ? nth(first)
      : null;
  if (which === null) return null;
  return `RRULE:FREQ=YEARLY;BYMONTH=${first.getUTCMonth() + 1};BYDAY=${which}${WEEKDAYS[first.getUTCDay()]}`;
}

const known = new Map<string, string[]>();

/** The zone's rules from the year before `from` on, as the lines of a calendar file. */
export function vtimezone(timeZone: string, from: Date): string[] {
  const year = from.getUTCFullYear() - 1;
  const key = `${timeZone} ${year}`;
  let lines = known.get(key);
  if (!lines) {
    if (known.size > 200) known.clear();
    lines = describe(timeZone, new Date(Date.UTC(year, 0, 1)));
    known.set(key, lines);
  }
  return lines;
}

function describe(timeZone: string, start: Date): string[] {
  const base = offsetMinutes(start, timeZone);
  // Seven years are enough to tell a rule from a coincidence, and to list what has none.
  const changes = clockChanges(timeZone, start, new Date(start.getTime() + 8 * 365 * DAY));
  const part = (c: { from: number; to: number; begins: string }, rule: string | null) => {
    const kind = c.to > c.from ? "DAYLIGHT" : "STANDARD";
    return [
      `BEGIN:${kind}`,
      `DTSTART:${c.begins}`,
      `TZOFFSETFROM:${offsetText(c.from)}`,
      `TZOFFSETTO:${offsetText(c.to)}`,
      ...(rule ? [rule] : []),
      `END:${kind}`,
    ];
  };
  const forward = changes.filter((c) => c.to > c.from);
  const back = changes.filter((c) => c.to < c.from);
  const rules = [yearlyRule(forward), yearlyRule(back)];
  const byRule = rules.every((r) => r !== null);
  const parts =
    changes.length === 0
      ? [
          part(
            { from: base, to: base, begins: stamp(new Date(start.getTime() + base * 60_000)) },
            null,
          ),
        ]
      : byRule
        ? [
            part({ ...forward[0]!, begins: stamp(wall(forward[0]!)) }, rules[0]!),
            part({ ...back[0]!, begins: stamp(wall(back[0]!)) }, rules[1]!),
          ]
        : changes.map((c) => part({ ...c, begins: stamp(wall(c)) }, null));
  return ["BEGIN:VTIMEZONE", `TZID:${timeZone}`, ...parts.flat(), "END:VTIMEZONE"];
}
