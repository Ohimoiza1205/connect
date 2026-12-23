/**
 * Reads a meeting written the way people say it: "Algebra tomorrow 4pm with Maya for 45 min".
 * Works on this device only, with plain rules. Returns null when no day or time is named, so an
 * ordinary search stays an ordinary search.
 */
export type Plan = {
  title: string;
  /** YYYY-MM-DD and HH:MM in the person's own time zone. */
  date: string;
  time: string;
  durationMin: number;
  /** Names as typed; matched with people the person knows on the next page. */
  who: string[];
  /** A time was written, not only a day: more likely a plan than a search. */
  sure: boolean;
};

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const pad = (n: number) => String(n).padStart(2, "0");

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function planFrom(line: string, now: { date: string; time: string }): Plan | null {
  let rest = ` ${line.trim()} `;
  /** Takes the first match out of the line. */
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(rest);
    if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return m;
  };

  let durationMin = 30;
  const length =
    take(
      /\bfor (?:(half an hour)|(an hour)|(\d{1,3}) ?(m(?:in(?:ute)?s?)?|h(?:(?:ou)?rs?)?))\b/i,
    ) ?? null;
  if (length) {
    durationMin = length[1]
      ? 30
      : length[2]
        ? 60
        : Number(length[3]) * (length[4]!.toLowerCase().startsWith("h") ? 60 : 1);
    if (durationMin < 5 || durationMin > 24 * 60) durationMin = 30;
  }

  let time: string | null = null;
  const clock =
    take(/\b(?:at )?(\d{1,2})(?:[:.](\d{2}))? ?(am|pm|a\.m\.|p\.m\.)(?=\W)/i) ??
    take(/\b(?:at )?(\d{1,2}):(\d{2})\b/i) ??
    take(/\bat (\d{1,2})\b(?![:.\d])/i);
  if (clock) {
    let hour = Number(clock[1]);
    const half = clock[3]?.toLowerCase()[0];
    if (half && (hour < 1 || hour > 12)) return null;
    if (half === "p" && hour < 12) hour += 12;
    if (half === "a" && hour === 12) hour = 0;
    // "at 4" means the afternoon to nearly everyone.
    if (!half && clock[2] === undefined && hour >= 1 && hour <= 7) hour += 12;
    const minute = Number(clock[2] ?? 0);
    if (hour > 23 || minute > 59) return null;
    time = `${pad(hour)}:${pad(minute)}`;
  } else if (take(/\b(?:at )?(?:noon|midday)\b/i)) time = "12:00";

  let date: string | null = null;
  const near = take(/\b(today|tonight|tomorrow)\b/i)?.[1]?.toLowerCase();
  if (near) {
    date = near === "tomorrow" ? addDays(now.date, 1) : now.date;
    if (near === "tonight" && !time) time = "19:00";
  }
  if (!date) {
    const m =
      take(new RegExp(`\\b(?:on )?${MONTH}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`, "i")) ??
      take(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}\\b`, "i"));
    if (m) {
      const [month, day] = /^\d/.test(m[1]!) ? [m[2]!, m[1]!] : [m[1]!, m[2]!];
      const index = MONTHS.indexOf(month.slice(0, 3).toLowerCase());
      const year = Number(now.date.slice(0, 4));
      const at = (y: number) => `${y}-${pad(index + 1)}-${pad(Number(day))}`;
      const candidate = at(year) < now.date ? at(year + 1) : at(year);
      const check = new Date(`${candidate}T12:00:00Z`);
      if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== candidate) {
        return null;
      }
      date = candidate;
    }
  }
  if (!date) {
    // Short names ("sat", "sun") only count next to a time: they are ordinary words too.
    const m = take(
      time
        ? /\b(?:on |next |this )?(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|rs|rsday|urday)?\b/i
        : /\b(?:on |next |this )?(sun|mon|tues|wednes|thurs|fri|satur)day\b/i,
    );
    if (m) {
      const wanted = DAYS.findIndex((d) => d.startsWith(m[1]!.slice(0, 3).toLowerCase()));
      const today = new Date(`${now.date}T12:00:00Z`).getUTCDay();
      let ahead = (wanted - today + 7) % 7;
      if (ahead === 0 && (!time || time <= now.time)) ahead = 7;
      date = addDays(now.date, ahead);
    }
  }
  if (!date && !time) return null;
  const sure = time !== null;
  if (!date) date = time! > now.time ? now.date : addDays(now.date, 1);
  if (!time) {
    const hour = Number(now.time.slice(0, 2)) + 1;
    time = date === now.date && hour < 24 ? `${pad(hour)}:00` : "09:00";
  }

  const withWhom = take(/\bwith (.+)$/i);
  const who = withWhom
    ? withWhom[1]!
        .split(/,|&|\band\b/i)
        .map((n) => n.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];
  const title = rest
    .replace(/\s+/g, " ")
    .replace(/^[\s,.:-]+|[\s,.:-]+$/g, "")
    .replace(/\b(?:on|at)$/i, "")
    .trim()
    .slice(0, 120);
  return {
    title: title ? title[0]!.toUpperCase() + title.slice(1) : "",
    date,
    time,
    durationMin,
    who,
    sure,
  };
}

/**
 * A plan on its way to the scheduling form. Kept in this tab's memory only: names and titles do
 * not belong in web addresses.
 */
let handed: Plan | null = null;
export const handOver = (plan: Plan | null) => {
  handed = plan;
};
export const handedOver = () => handed;
