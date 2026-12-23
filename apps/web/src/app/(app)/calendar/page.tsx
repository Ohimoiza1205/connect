import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { FeedLink } from "@/components/calendar/feed-link";
import { WeekGrid, WeekList, type WeekDay } from "@/components/calendar/week";
import { buttonVariants } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog";
import { clock } from "@/lib/relative-time";
import { feedAction } from "@/server/actions/calendar";
import { calendarFor } from "@/server/calendar/service";
import { db } from "@/server/db";
import { utcToZoned, zonedToUtc } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Calendar" };

const DAYS = 7;

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week that holds `day` (YYYY-MM-DD). */
function mondayOf(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/** A real date in this century, or null: the address bar can hold anything. */
function realDay(day: string | string[] | undefined): string | null {
  if (typeof day !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(day)) return null;
  const t = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(day) ? day : null;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Calendar (CAL-01): a week of meetings and due work, in the person's time zone. */
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const { user } = await requireActiveUser();
  const { week } = await searchParams;
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const today = utcToZoned(now, timeZone).date;
  const start = mondayOf(realDay(week) ?? today);
  const end = addDays(start, DAYS);
  const from = zonedToUtc(start, "00:00", timeZone)!;
  const to = zonedToUtc(end, "00:00", timeZone)!;
  const [events, feed] = await Promise.all([
    calendarFor(user, from, to),
    db().user.findUnique({ where: { id: user.id }, select: { calendarTokenHash: true } }),
  ]);

  const f = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" });
  const days: WeekDay[] = Array.from({ length: DAYS }, (_, i) => {
    const date = addDays(start, i);
    const at = new Date(`${date}T00:00:00Z`);
    return {
      date,
      weekday: f({ weekday: "short" }).format(at),
      number: String(at.getUTCDate()),
      today: date === today,
      due: [],
      meetings: [],
    };
  });
  const byDate = new Map(days.map((d) => [d.date, d]));
  for (const e of events) {
    const s = utcToZoned(e.start, timeZone);
    if (e.kind === "due") {
      byDate.get(s.date)?.due.push({
        key: e.key,
        title: e.title,
        href: e.href,
        detail: `${e.detail}. Due at ${clock(e.start, timeZone)}.`,
        done: Boolean(e.done),
      });
      continue;
    }
    // A meeting that runs past midnight is drawn on both days.
    const until = utcToZoned(e.end!, timeZone);
    for (let date = s.date; date <= until.date; date = addDays(date, 1)) {
      const startMin = date === s.date ? minutes(s.time) : 0;
      const endMin = date === until.date ? minutes(until.time) : 24 * 60;
      if (endMin <= startMin && date !== s.date) continue;
      byDate.get(date)?.meetings.push({
        key: `${e.key}:${date}`,
        title: e.title,
        href: e.href,
        time: `${clock(e.start, timeZone)} to ${clock(e.end!, timeZone)}`,
        detail: e.detail,
        colour: e.colour,
        startMin,
        endMin,
        past: e.end! <= now,
      });
    }
  }

  const a = new Date(`${start}T00:00:00Z`);
  const b = new Date(`${addDays(end, -1)}T00:00:00Z`);
  const title =
    a.getUTCMonth() === b.getUTCMonth()
      ? f({ month: "long", year: "numeric" }).format(b)
      : `${f({ month: "short" }).format(a)} to ${f({ month: "short", year: "numeric" }).format(b)}`;
  const arrow =
    "grid size-11 place-items-center rounded-md text-text-2 hover:bg-surface hover:text-text";

  return (
    <div className="lg:-mb-12">
      <h1 className="sr-only">Calendar</h1>
      <div className="mb-5 flex flex-wrap items-center gap-x-1 gap-y-3">
        <p className="mr-2 text-[1.75rem] leading-tight font-semibold tracking-tight">{title}</p>
        <nav aria-label="Weeks" className="mr-auto flex items-center">
          <Link href={`/calendar?week=${addDays(start, -DAYS)}`} className={arrow}>
            <AppIcon name="chevronLeft" />
            <span className="sr-only">Previous week</span>
          </Link>
          <Link href={`/calendar?week=${end}`} className={arrow}>
            <AppIcon name="chevronRight" />
            <span className="sr-only">Next week</span>
          </Link>
          {start !== mondayOf(today) ? (
            <Link href="/calendar" className={buttonVariants({ variant: "ghost" })}>
              This week
            </Link>
          ) : null}
        </nav>
        <Link
          href="/meetings/new"
          className={buttonVariants({ className: "min-h-11 max-lg:hidden" })}
        >
          Schedule
        </Link>
      </div>
      <div className="max-lg:hidden">
        <WeekGrid days={days} timeZone={timeZone} serverNow={now.toISOString()} />
      </div>
      <div className="lg:hidden">
        <WeekList key={start} days={days} />
        <Link
          href="/meetings/new"
          className={buttonVariants({ size: "lg", className: "mt-8 w-full" })}
        >
          <AppIcon name="calendar" />
          Schedule
        </Link>
      </div>
      <DialogButton
        button="Show this in Google, Outlook or Apple Calendar"
        title="See this in your own calendar"
        className="mt-2 min-h-11 text-left font-medium text-accent hover:underline"
      >
        <p className="mb-4 text-text-2">
          A private address for your own calendar. Your meetings and due work show up there and stay
          up to date.
        </p>
        <FeedLink on={Boolean(feed?.calendarTokenHash)} action={feedAction} />
      </DialogButton>
    </div>
  );
}
