import { plainStart, type Series } from "./series";
import { rrule, splitRepeat } from "@/lib/repeat";
import { utcToZoned, zonedToUtc, type Recurrence } from "./time";
import { vtimezone } from "./vtimezone";

/** Calendar invitation files (RFC 5545) for scheduled meetings (MEET-05). */
export interface IcsMeeting {
  id: string;
  title: string;
  startsAt: Date;
  durationMin: number;
  timeZone: string;
  recurrence: Recurrence;
  sequence: number;
  link: string;
  organizer: { name: string; email: string };
  attendees: string[];
  /** Single dates that are not like the others. */
  changes?: IcsChange[];
  /** Only this date is asked for or taken back, not the whole series. */
  only?: IcsChange;
}

/** A date of the repeat (`was`) that is at another time now, or not at all. */
export type IcsChange = { was: Date; startsAt: Date | null; durationMin: number };

/** Dates a meeting was held on before its repeat was changed. They are events of their own now. */
export type IcsKept = { day: string; startsAt: Date; durationMin: number };

export function keptFor(m: Series): IcsKept[] {
  return (m.changes ?? []).flatMap((c) =>
    c.startsAt && !plainStart(m, c.day)
      ? [{ day: c.day, startsAt: c.startsAt, durationMin: c.durationMin ?? m.durationMin }]
      : [],
  );
}

/** A meeting's changed dates as calendars know them. Days kept from an older repeat are left out. */
export function changesFor(m: Series): IcsChange[] {
  return (m.changes ?? []).flatMap((c) => {
    const was = plainStart(m, c.day);
    return was ? [{ was, startsAt: c.startsAt, durationMin: c.durationMin ?? m.durationMin }] : [];
  });
}

export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Fold lines longer than 75 octets, as RFC 5545 section 3.1 requires. */
export function fold(line: string): string {
  const bytes = new TextEncoder();
  if (bytes.encode(line).length <= 75) return line;
  const out: string[] = [];
  let current = "";
  for (const char of line) {
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes.encode(current + char).length > limit) {
      out.push(current);
      current = char;
    } else current += char;
  }
  out.push(current);
  return out.join("\r\n ");
}

const utcStamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const localStamp = (d: Date, tz: string) => {
  const { date, time } = utcToZoned(d, tz);
  return `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
};

type Times = Pick<IcsMeeting, "startsAt" | "durationMin" | "timeZone" | "recurrence" | "changes">;

/** The end of the last day, in UTC as calendars ask for beside a start with a time zone. */
function untilOf(m: Times): string {
  const { until } = splitRepeat(m.recurrence);
  const end = until && zonedToUtc(until, "23:59", m.timeZone);
  return end ? `;UNTIL=${utcStamp(end)}` : "";
}

/**
 * One-off meetings use UTC times. Repeating meetings use the host's time zone so they keep the
 * same local time across daylight saving changes.
 */
function whenLines(m: Times): string[] {
  const end = new Date(m.startsAt.getTime() + m.durationMin * 60_000);
  if (m.recurrence === "none") return [`DTSTART:${utcStamp(m.startsAt)}`, `DTEND:${utcStamp(end)}`];
  const zoned = (name: string, d: Date) =>
    `${name};TZID=${m.timeZone}:${localStamp(d, m.timeZone)}`;
  return [
    zoned("DTSTART", m.startsAt),
    zoned("DTEND", end),
    `RRULE:${rrule(m.recurrence)}${untilOf(m)}`,
    ...(m.changes ?? []).filter((c) => !c.startsAt).map((c) => zoned("EXDATE", c.was)),
  ];
}

/** The lines that name one date of a series and say when it is now. */
function oneDateLines(m: Times, c: IcsChange): string[] {
  const start = c.startsAt ?? c.was;
  const zoned = (name: string, d: Date) =>
    `${name};TZID=${m.timeZone}:${localStamp(d, m.timeZone)}`;
  return [
    zoned("RECURRENCE-ID", c.was),
    zoned("DTSTART", start),
    zoned("DTEND", new Date(start.getTime() + c.durationMin * 60_000)),
  ];
}

/**
 * Build an invitation (METHOD:REQUEST) or a cancellation (METHOD:CANCEL), for the whole
 * meeting or for one date of it.
 */
export function buildIcs(m: IcsMeeting, method: "REQUEST" | "CANCEL", now = new Date()): string {
  const description = `Join the meeting: ${m.link}\n\nOpens in your browser. No download needed.`;
  const event = (when: string[]) => [
    "BEGIN:VEVENT",
    `UID:${m.id}@connect`,
    `SEQUENCE:${m.sequence}`,
    `DTSTAMP:${utcStamp(now)}`,
    ...when,
    `SUMMARY:${escapeText(m.title)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `LOCATION:${escapeText(m.link)}`,
    `URL:${m.link}`,
    `ORGANIZER;CN="${m.organizer.name.replace(/["\r\n]/g, " ")}":mailto:${m.organizer.email}`,
    ...m.attendees.map((a) => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=FALSE:mailto:${a}`),
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
  ];
  const events = m.only
    ? [oneDateLines(m, m.only)]
    : [whenLines(m), ...(method === "REQUEST" ? movedDates(m) : [])];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Connect//Meetings//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    ...(m.only || m.recurrence !== "none" ? vtimezone(m.timeZone, m.startsAt) : []),
    ...events.flatMap(event),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

const movedDates = (m: Times) =>
  (m.changes ?? []).filter((c) => c.startsAt).map((c) => oneDateLines(m, c));

export interface FeedMeeting {
  id: string;
  title: string;
  startsAt: Date;
  durationMin: number;
  timeZone: string;
  recurrence: Recurrence;
  sequence: number;
  link: string;
  changes?: IcsChange[];
  kept?: IcsKept[];
}

export interface FeedDue {
  id: string;
  title: string;
  className: string;
  dueAt: Date;
  link: string;
}

/**
 * A subscription calendar (CAL-03): the person's meetings as series and assignment due times
 * as short events. No attendee or organizer addresses are included, so a leaked feed shows
 * titles and times only.
 */
export function buildFeed(
  name: string,
  meetings: FeedMeeting[],
  due: FeedDue[],
  now = new Date(),
): string {
  const zones = new Map<string, Date>();
  for (const m of meetings) {
    const first = zones.get(m.timeZone);
    if (m.recurrence !== "none" && (!first || m.startsAt < first))
      zones.set(m.timeZone, m.startsAt);
  }
  const events = [
    ...[...zones].flatMap(([zone, first]) => vtimezone(zone, first)),
    ...meetings.flatMap((m) =>
      [
        ...[whenLines(m), ...movedDates(m)].map((when) => ({ uid: m.id, when })),
        ...(m.kept ?? []).map((k) => ({
          uid: `${m.id}-${k.day}`,
          when: whenLines({ ...k, timeZone: m.timeZone, recurrence: "none" }),
        })),
      ].flatMap(({ uid, when }) => [
        "BEGIN:VEVENT",
        `UID:${uid}@connect`,
        `SEQUENCE:${m.sequence}`,
        `DTSTAMP:${utcStamp(now)}`,
        ...when,
        `SUMMARY:${escapeText(m.title)}`,
        `DESCRIPTION:${escapeText(`Join the meeting: ${m.link}`)}`,
        `URL:${m.link}`,
        "END:VEVENT",
      ]),
    ),
    ...due.flatMap((d) => [
      "BEGIN:VEVENT",
      `UID:due-${d.id}@connect`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${utcStamp(d.dueAt)}`,
      `DTEND:${utcStamp(d.dueAt)}`,
      `SUMMARY:${escapeText(`Due: ${d.title} (${d.className})`)}`,
      `DESCRIPTION:${escapeText(`Open the assignment: ${d.link}`)}`,
      `URL:${d.link}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    ]),
  ];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Connect//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    ...events,
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
