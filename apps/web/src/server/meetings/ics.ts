import { utcToZoned, type Recurrence } from "./time";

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

const RRULE: Record<Exclude<Recurrence, "none">, string> = {
  daily: "FREQ=DAILY",
  weekdays: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
  weekly: "FREQ=WEEKLY",
};

/**
 * Build an invitation (METHOD:REQUEST) or a cancellation (METHOD:CANCEL). One-off meetings use
 * UTC times. Repeating meetings use the host's time zone so they keep the same local time across
 * daylight saving changes.
 */
export function buildIcs(m: IcsMeeting, method: "REQUEST" | "CANCEL", now = new Date()): string {
  const end = new Date(m.startsAt.getTime() + m.durationMin * 60_000);
  const repeating = m.recurrence !== "none";
  const when = repeating
    ? [
        `DTSTART;TZID=${m.timeZone}:${localStamp(m.startsAt, m.timeZone)}`,
        `DTEND;TZID=${m.timeZone}:${localStamp(end, m.timeZone)}`,
        `RRULE:${RRULE[m.recurrence as Exclude<Recurrence, "none">]}`,
      ]
    : [`DTSTART:${utcStamp(m.startsAt)}`, `DTEND:${utcStamp(end)}`];
  const description = `Join the meeting: ${m.link}\n\nOpens in your browser. No download needed.`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Connect//Meetings//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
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
    ...m.attendees.map((a) => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`),
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

export interface FeedMeeting {
  id: string;
  title: string;
  startsAt: Date;
  durationMin: number;
  timeZone: string;
  recurrence: Recurrence;
  sequence: number;
  link: string;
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
  const events = [
    ...meetings.flatMap((m) => {
      const end = new Date(m.startsAt.getTime() + m.durationMin * 60_000);
      const when =
        m.recurrence !== "none"
          ? [
              `DTSTART;TZID=${m.timeZone}:${localStamp(m.startsAt, m.timeZone)}`,
              `DTEND;TZID=${m.timeZone}:${localStamp(end, m.timeZone)}`,
              `RRULE:${RRULE[m.recurrence as Exclude<Recurrence, "none">]}`,
            ]
          : [`DTSTART:${utcStamp(m.startsAt)}`, `DTEND:${utcStamp(end)}`];
      return [
        "BEGIN:VEVENT",
        `UID:${m.id}@connect`,
        `SEQUENCE:${m.sequence}`,
        `DTSTAMP:${utcStamp(now)}`,
        ...when,
        `SUMMARY:${escapeText(m.title)}`,
        `DESCRIPTION:${escapeText(`Join the meeting: ${m.link}`)}`,
        `URL:${m.link}`,
        "END:VEVENT",
      ];
    }),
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
