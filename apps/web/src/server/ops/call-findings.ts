import { median, mostAtOnce, percentile, share, weekGrid } from "./call-stats";
import { met, outcomeOf, secondsOf, WEEKDAYS, type CallRow, type Clock } from "./call-filter";

/**
 * What stands out (D-100). Each finding is a rule with a threshold, not a guess: it says what was
 * counted, and it stays silent while there are too few calls for the number to mean something.
 */

export type Finding = {
  key: string;
  tone: "bad" | "warn" | "info" | "ok";
  title: string;
  detail: string;
  /** Changes to the filter that show the calls behind it. */
  show?: Record<string, string>;
};

export type BrowserStat = { name: string; people: number; troubled: number };
export type Minutes = { used: number; limit: number | null };

export type FindingInput = {
  rows: CallRow[];
  before: CallRow[];
  /** Whether there were calls written down in the whole time before. */
  beforeKnown: boolean;
  /** The first call that was written down. Days up to it say nothing. */
  since: Date | null;
  days: string[];
  today: string;
  clock: (d: Date) => Clock;
  now: Date;
  browsers: BrowserStat[];
  minutes: Minutes;
};

const num = (n: number) => new Intl.NumberFormat("en-US").format(n);
const pct = (n: number) => `${Math.round(n * 100)}%`;
export function lengthText(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} sec`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h >= 100) return `${num(Math.round(min / 60))} h`;
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
}
const shortDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
export const dayText = (day: string) =>
  shortDay.format(new Date(`${day}T12:00:00Z`)).replace(",", "");

/** How far two counts are apart, in steps of what chance alone would do. */
const apart = (a: number, b: number) => (a + b === 0 ? 0 : (a - b) / Math.sqrt(a + b));

export function findings(i: FindingInput): Finding[] {
  const out: Finding[] = [];
  const { rows, now } = i;
  const held = rows.filter(met);
  const over = held.filter((r) => r.endedAt);

  // Video minutes: the one that stops calls for everyone.
  if (i.minutes.limit) {
    const { used, limit } = i.minutes;
    const day = now.getUTCDate();
    const inMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
    const rate = used / Math.max(1, day - 1 + now.getUTCHours() / 24);
    const left = (limit - used) / rate;
    if (used >= limit * 0.1 && day >= 3 && day + left <= inMonth) {
      const out_ = new Date(now.getTime() + Math.max(0, left) * 86_400_000);
      out.push({
        key: "minutes",
        tone: "bad",
        title:
          used >= limit
            ? "This month's video minutes are used up"
            : `Video minutes run out around ${dayText(out_.toISOString().slice(0, 10))}`,
        detail: `${pct(used / limit)} of the month's ${num(limit)} minutes are used after ${day} days.`,
      });
    }
  }

  // Browsers that do worse than the rest.
  const everyone = i.browsers.reduce(
    (n, b) => ({ people: n.people + b.people, troubled: n.troubled + b.troubled }),
    { people: 0, troubled: 0 },
  );
  for (const b of i.browsers) {
    const rest = { people: everyone.people - b.people, troubled: everyone.troubled - b.troubled };
    if (b.people < 10 || rest.people < 10 || b.troubled < 3) continue;
    const [p, q] = [b.troubled / b.people, rest.troubled / rest.people];
    const all = everyone.troubled / everyone.people;
    const z = (p - q) / Math.sqrt(all * (1 - all) * (1 / b.people + 1 / rest.people) || 1);
    if (z > 2.6 && p - q >= 0.05) {
      out.push({
        key: `browser:${b.name}`,
        tone: "bad",
        title: `${b.name} has more connection trouble than other browsers`,
        detail: `${pct(p)} of ${num(b.people)} people had trouble, against ${pct(q)} with other browsers.`,
        show: { outcome: "trouble" },
      });
    }
  }

  const trouble = share(over, (r) => outcomeOf(r) === "trouble") ?? 0;
  if (over.length >= 10 && trouble >= 0.1) {
    const lost = over.reduce((n, r) => n + r.lost, 0);
    out.push({
      key: "trouble",
      tone: trouble >= 0.25 ? "bad" : "warn",
      title: `The connection was bad in ${pct(trouble)} of calls`,
      detail: `For a quarter of the people in them or more. Connections broke ${num(lost)} times.`,
      show: { outcome: "trouble" },
    });
  }

  const planned = rows.filter((r) => r.kind !== "call" && r.endedAt);
  const alone = share(planned, (r) => outcomeOf(r) === "alone") ?? 0;
  if (planned.length >= 10 && alone >= 0.15) {
    out.push({
      key: "alone",
      tone: "warn",
      title: `In ${pct(alone)} of meetings nobody else came`,
      detail: `${planned.filter((r) => outcomeOf(r) === "alone").length} of ${num(planned.length)}. The one who opened it left alone after ${lengthText(median(planned.filter((r) => outcomeOf(r) === "alone").map((r) => secondsOf(r, now))) ?? 0)}, typically.`,
      show: { outcome: "alone" },
    });
  }

  // More or fewer calls than before, beyond what chance does.
  if (i.beforeKnown) {
    const z = apart(rows.length, i.before.length);
    if (Math.abs(z) > 2.6) {
      out.push({
        key: "volume",
        tone: z > 0 ? "ok" : "warn",
        title:
          z > 0
            ? `More calls: ${num(rows.length)}, after ${num(i.before.length)}`
            : `Fewer calls: ${num(rows.length)}, after ${num(i.before.length)}`,
        detail: `Compared with the ${i.days.length} days before.`,
      });
    }
    const [a, b] = [held, i.before.filter(met)].map((l) => median(l.map((r) => secondsOf(r, now))));
    if (held.length >= 15 && b && a && i.before.filter(met).length >= 15) {
      const by = a / b;
      if (by > 1.25 || by < 0.8) {
        out.push({
          key: "length",
          tone: "info",
          title: `Calls are ${by > 1 ? "longer" : "shorter"}: ${lengthText(a)}, after ${lengthText(b)}`,
          detail: "The typical length, against the time before.",
        });
      }
    }
  }

  // Days unlike the same day in other weeks.
  const firstDay = i.since ? i.clock(i.since).day : "";
  const perDay = new Map(i.days.filter((d) => d > firstDay).map((d) => [d, 0]));
  for (const r of rows) {
    const d = i.clock(r.startedAt).day;
    if (perDay.has(d)) perDay.set(d, perDay.get(d)! + 1);
  }
  const odd = [...perDay].flatMap(([day, n]) => {
    if (day === i.today) return [];
    const like = [...perDay].filter(
      ([d]) =>
        d !== day && d !== i.today && (Date.parse(d) - Date.parse(day)) % (7 * 86_400_000) === 0,
    );
    if (like.length < 3) return [];
    const usual = median(like.map(([, m]) => m)) ?? 0;
    const z = (n - usual) / Math.sqrt(Math.max(usual, 1));
    return Math.abs(z) > 3 && Math.abs(n - usual) >= 5 ? [{ day, n, usual, z }] : [];
  });
  for (const o of odd.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 2)) {
    out.push({
      key: `day:${o.day}`,
      tone: "info",
      title: `${dayText(o.day)} was ${o.n > o.usual ? "busier" : "quieter"} than usual`,
      detail: `${o.n} calls. The same day in other weeks has ${Math.round(o.usual)}.`,
      show: { from: o.day, to: o.day },
    });
  }

  // Against the plan.
  const withPlan = over.filter((r) => r.plannedMin && r.plannedAt);
  if (withPlan.length >= 8) {
    const extra = withPlan.map((r) => secondsOf(r, now) - r.plannedMin! * 60);
    const late = extra.filter((s) => s > 300).length / extra.length;
    const early = extra.filter((s) => s < -300).length / extra.length;
    if (late >= 0.5) {
      out.push({
        key: "overrun",
        tone: "info",
        title: `Planned meetings run over by ${lengthText(median(extra.filter((s) => s > 0)) ?? 0)}`,
        detail: `${pct(late)} of ${num(withPlan.length)} were more than 5 minutes longer than planned.`,
        show: { kind: "scheduled" },
      });
    } else if (early >= 0.6) {
      out.push({
        key: "early",
        tone: "info",
        title: `Planned meetings end ${lengthText(-(median(extra.filter((s) => s < 0)) ?? 0))} early`,
        detail: `${pct(early)} of ${num(withPlan.length)} were more than 5 minutes shorter than planned.`,
        show: { kind: "scheduled" },
      });
    }
  }
  const hosted = over.filter((r) => r.kind !== "call" && r.hostWait !== null);
  const waited = hosted.filter((r) => r.hostWait! >= 120);
  if (hosted.length >= 8 && waited.length / hosted.length >= 0.2) {
    out.push({
      key: "waiting",
      tone: "warn",
      title: `People wait for the host in ${pct(waited.length / hosted.length)} of meetings`,
      detail: `For ${lengthText(median(waited.map((r) => r.hostWait!)) ?? 0)}, typically.`,
    });
  }

  // Meetings that used to take place and no longer do.
  const series = [...Map.groupBy(rows, (r) => r.meetingId).values()].filter(
    (l) => l.length >= 3 && l[0]!.kind !== "call",
  );
  const quiet = series.filter((l) => {
    const t = l.map((r) => r.startedAt.getTime()).sort((a, b) => a - b);
    const usual = median(t.slice(1).map((x, k) => x - t[k]!))!;
    return usual > 12 * 3_600_000 && now.getTime() - t.at(-1)! > 2.5 * usual;
  });
  if (quiet.length > 0) {
    out.push({
      key: "quiet",
      tone: "warn",
      title: `${num(quiet.length)} regular ${quiet.length === 1 ? "meeting has" : "meetings have"} stopped`,
      detail: `Of ${num(series.length)} that took place three times or more. Nobody came for over twice their usual gap.`,
    });
  }

  // The rhythm of the week.
  if (rows.length >= 30) {
    const grid = weekGrid(rows, i.clock);
    let best = { n: 0, d: 0, h: 0 };
    grid.forEach((hours, d) => hours.forEach((n, h) => n > best.n && (best = { n, d, h })));
    if (best.n >= 5) {
      const h = (x: number) => `${String(x % 24).padStart(2, "0")}:00`;
      out.push({
        key: "peak",
        tone: "info",
        title: `Busiest: ${WEEKDAYS[best.d]!.label}, ${h(best.h)} to ${h(best.h + 1)}`,
        detail: `${num(best.n)} calls began then. At most ${mostAtOnce(rows, now)?.calls ?? 0} calls went on at once.`,
        show: { weekday: String(best.d + 1), hour: String(best.h) },
      });
    }
  }

  // A few hosts, or many.
  const hosts = [
    ...Map.groupBy(
      held.filter((r) => r.hostId),
      (r) => r.hostId,
    ).values(),
  ]
    .map((l) => l.reduce((n, r) => n + r.personSec, 0))
    .sort((a, b) => b - a);
  if (hosts.length >= 20) {
    const top = hosts.slice(0, Math.ceil(hosts.length / 10));
    const part =
      top.reduce((a, b) => a + b, 0) /
      Math.max(
        1,
        hosts.reduce((a, b) => a + b, 0),
      );
    if (part >= 0.4) {
      out.push({
        key: "few",
        tone: "info",
        title: `${top.length} of ${hosts.length} hosts make ${pct(part)} of the time in calls`,
        detail: "Calls would drop sharply if a few of them stopped.",
      });
    }
  }

  // The whiteboard is what sets Connect apart.
  const drawn = over.filter((r) => r.boardMin > 0);
  const plain = over.filter((r) => r.boardMin === 0);
  if (drawn.length >= 8 && plain.length >= 8) {
    const [w, o] = [drawn, plain].map((l) => median(l.map((r) => secondsOf(r, now)))!);
    out.push({
      key: "board",
      tone: "info",
      title: `The whiteboard is used in ${pct(drawn.length / over.length)} of calls`,
      detail: `Those last ${lengthText(w!)}, the others ${lengthText(o!)}.`,
      show: { used: "board" },
    });
  }
  return out;
}

/** Slowest tenth of the ways in, for the table. */
export const slowest = (ms: number[]) => percentile(ms, 0.9);
