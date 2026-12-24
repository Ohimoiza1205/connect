/**
 * How a meeting repeats, as one short text: "none", "daily", "weekdays", "weekly", "biweekly",
 * "days:MO,WE" (chosen days of the week), "monthly:24" (a date), "monthly:last" (the last day),
 * "monthly:2TH" (the second Thursday) or "monthly:lastFR". Any of them can end with
 * ";until=2027-06-30", the last day it may be on. Pure functions, used by the form and the server.
 */
export type Recurrence = string;

export const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
const NAMES: Record<Weekday, string> = {
  SU: "Sunday",
  MO: "Monday",
  TU: "Tuesday",
  WE: "Wednesday",
  TH: "Thursday",
  FR: "Friday",
  SA: "Saturday",
};
export const weekdayName = (d: Weekday) => NAMES[d];

/** What the form offers. The rest is worked out from the date and the days that were ticked. */
export const REPEAT_KINDS = [
  "none",
  "daily",
  "weekdays",
  "weekly",
  "biweekly",
  "days",
  "monthly",
  "monthlyDay",
] as const;
export type RepeatKind = (typeof REPEAT_KINDS)[number];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const lastOfMonth = (d: Date) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();

export function splitRepeat(r: Recurrence): { rule: string; until: string | null } {
  const [rule = "none", end] = r.split(";until=");
  return { rule, until: end && DAY.test(end) ? end : null };
}

export function kindOf(r: Recurrence): RepeatKind {
  const { rule } = splitRepeat(r);
  if (rule.startsWith("days:")) return "days";
  if (rule.startsWith("monthly:"))
    return /^monthly:(\d+|last)$/.test(rule) ? "monthly" : "monthlyDay";
  return (REPEAT_KINDS as readonly string[]).includes(rule) ? (rule as RepeatKind) : "none";
}

/** The chosen days of the week of a rule, Monday first. */
export function daysOf(r: Recurrence): Weekday[] {
  const { rule } = splitRepeat(r);
  return rule.startsWith("days:") ? inOrder(rule.slice(5).split(",") as Weekday[]) : [];
}
const inOrder = (days: Weekday[]) =>
  [...new Set(days)].sort(
    (a, b) => ((WEEKDAYS.indexOf(a) + 6) % 7) - ((WEEKDAYS.indexOf(b) + 6) % 7),
  );

/**
 * The rule for what was chosen in the form, given its first date. `before` is what the meeting had:
 * "the 30th" stays the 30th when the next date to change happens to be the last day of April.
 */
export function makeRepeat(
  kind: RepeatKind,
  day: string,
  days: Weekday[],
  until: string | null,
  before?: Recurrence,
): Recurrence {
  if (kind === "none" || !DAY.test(day)) return "none";
  const d = at(day);
  let rule: string = kind;
  if (kind === "days")
    rule = `days:${inOrder(days.length ? days : [WEEKDAYS[d.getUTCDay()]!]).join(",")}`;
  if (kind === "monthly" || kind === "monthlyDay") {
    const old = before && kindOf(before) === kind ? splitRepeat(before).rule : null;
    const date = d.getUTCDate();
    const nth = Math.ceil(date / 7);
    if (old && ruleHas(old, day, d)) rule = old;
    else if (kind === "monthly") rule = `monthly:${date === lastOfMonth(d) ? "last" : date}`;
    else rule = `monthly:${nth > 4 ? "last" : nth}${WEEKDAYS[d.getUTCDay()]}`;
  }
  return until ? `${rule};until=${until}` : rule;
}

function ruleHas(rule: string, first: string, day: Date): boolean {
  const weekday = day.getUTCDay();
  if (rule === "daily") return true;
  if (rule === "weekdays") return weekday >= 1 && weekday <= 5;
  if (rule === "weekly") return weekday === at(first).getUTCDay();
  if (rule === "biweekly")
    return Math.round((day.getTime() - at(first).getTime()) / 86_400_000) % 14 === 0;
  if (rule.startsWith("days:")) return rule.slice(5).split(",").includes(WEEKDAYS[weekday]!);
  const month = /^monthly:(last|\d{1,2})?([A-Z]{2})?$/.exec(rule);
  if (!month) return false;
  const [, which, name] = month;
  const date = day.getUTCDate();
  if (!name) return date === (which === "last" ? lastOfMonth(day) : Number(which));
  if (name !== WEEKDAYS[weekday]) return false;
  return which === "last" ? date + 7 > lastOfMonth(day) : Math.ceil(date / 7) === Number(which);
}

/** Whether a repeat that began on `first` (YYYY-MM-DD) has this day. */
export function repeatsOn(r: Recurrence, first: string, day: Date): boolean {
  const { rule, until } = splitRepeat(r);
  return !(until && day.toISOString().slice(0, 10) > until) && ruleHas(rule, first, day);
}

/** The most days there can be between two dates of any repeat (31 July to 31 October is less). */
export const LONGEST_GAP = 64;

/** The first day from this one on that a repeat can begin on: "every weekday" never on a Saturday. */
export function firstDayOf(r: Recurrence, day: string): string {
  const { rule } = splitRepeat(r);
  if (rule === "none" || !DAY.test(day)) return day;
  const d = at(day);
  if (Number.isNaN(d.getTime())) return day;
  for (let i = 0; i <= LONGEST_GAP; i++) {
    const here = d.toISOString().slice(0, 10);
    if (ruleHas(rule, here, d)) return here;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return day;
}

const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const NTH = ["", "first", "second", "third", "fourth"];
const and = (words: string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** "every 2 weeks", for a line that has little room. */
export function repeatShort(r: Recurrence): string {
  const kind = kindOf(r);
  if (kind === "days") {
    const n = daysOf(r).length;
    return n === 1 ? "every week" : `${n} days a week`;
  }
  return {
    none: "",
    daily: "every day",
    weekdays: "every weekday",
    weekly: "every week",
    biweekly: "every 2 weeks",
    monthly: "every month",
    monthlyDay: "every month",
  }[kind];
}

/**
 * "every month on the second Thursday, until Jun 30, 2027". `seen` is a date of it as the reader's
 * own clock has it: where that is already the next day, naming the day would be wrong.
 */
export function repeatText(r: Recurrence, seen?: string): string {
  const { rule, until } = splitRepeat(r);
  const kind = kindOf(r);
  if (kind === "none") return "";
  const named = !seen || ruleHas(rule, seen, at(seen));
  let text = repeatShort(r);
  if (named && kind === "days") text = `every ${and(daysOf(r).map(weekdayName))}`;
  const [, which, name] = /^monthly:(last|\d{1,2})?([A-Z]{2})?$/.exec(rule) ?? [];
  if (named && which) {
    const nth = which === "last" ? "last" : NTH[Number(which)];
    text += name
      ? ` on the ${nth} ${NAMES[name as Weekday]}`
      : ` on the ${which === "last" ? "last day" : ordinal(Number(which))}`;
  }
  if (!until) return text;
  const end = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(at(until));
  return `${text}, until ${end}`;
}

/** The rule in the words of calendar files (RFC 5545), without its end. */
export function rrule(r: Recurrence): string {
  const { rule } = splitRepeat(r);
  if (rule === "daily") return "FREQ=DAILY";
  if (rule === "weekdays") return "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR";
  if (rule === "biweekly") return "FREQ=WEEKLY;INTERVAL=2";
  if (rule.startsWith("days:")) return `FREQ=WEEKLY;BYDAY=${daysOf(r).join(",")}`;
  const [, which, name] = /^monthly:(last|\d{1,2})?([A-Z]{2})?$/.exec(rule) ?? [];
  const nth = which === "last" ? "-1" : which;
  if (name) return `FREQ=MONTHLY;BYDAY=${nth}${name}`;
  if (which) return `FREQ=MONTHLY;BYMONTHDAY=${nth}`;
  return "FREQ=WEEKLY";
}
