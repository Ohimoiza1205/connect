import type { Metadata } from "next";
import Link from "next/link";
import { FeedLink } from "@/components/calendar/feed-link";
import { buttonVariants } from "@/components/ui/button";
import { feedAction } from "@/server/actions/calendar";
import { calendarFor } from "@/server/calendar/service";
import { db } from "@/server/db";
import { utcToZoned, zonedToUtc } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Calendar" };

const DAYS = 14;

/** Monday of the week that holds `day` (YYYY-MM-DD), as YYYY-MM-DD. */
function mondayOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Calendar (CAL-01): two weeks of meetings and due work, in the person's time zone. */
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { user } = await requireActiveUser();
  const { week } = await searchParams;
  const timeZone = user.timeZone ?? "UTC";
  const today = utcToZoned(new Date(), timeZone).date;
  const start = mondayOf(week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : today);
  const end = addDays(start, DAYS);
  const from = zonedToUtc(start, "00:00", timeZone)!;
  const to = zonedToUtc(end, "00:00", timeZone)!;
  const [events, feed] = await Promise.all([
    calendarFor(user, from, to),
    db().user.findUnique({ where: { id: user.id }, select: { calendarTokenHash: true } }),
  ]);

  const byDay = new Map<string, typeof events>();
  for (const e of events) {
    const day = utcToZoned(e.start, timeZone).date;
    byDay.set(day, [...(byDay.get(day) ?? []), e]);
  }
  const dayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
  const range = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
          <p className="text-sm text-text-2">
            {range.format(new Date(`${start}T00:00:00Z`))} to{" "}
            {range.format(new Date(`${addDays(end, -1)}T00:00:00Z`))}. Times in {timeZone}.
          </p>
        </div>
        <nav aria-label="Weeks" className="flex flex-wrap gap-2">
          <Link
            href={`/calendar?week=${addDays(start, -DAYS)}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Previous
          </Link>
          <Link href="/calendar" className={buttonVariants({ variant: "secondary", size: "sm" })}>
            This week
          </Link>
          <Link
            href={`/calendar?week=${end}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Next
          </Link>
        </nav>
      </div>

      {events.length === 0 ? (
        <p className="text-text-2">Nothing scheduled and nothing due in these two weeks.</p>
      ) : (
        <ol className="space-y-6">
          {[...byDay.entries()].map(([day, list]) => (
            <li key={day} aria-labelledby={`d-${day}`}>
              <h2 id={`d-${day}`} className="text-sm font-semibold">
                {dayLabel.format(new Date(`${day}T00:00:00Z`))}
                {day === today ? <span className="ml-2 text-accent">Today</span> : null}
              </h2>
              <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border-subtle">
                {list.map((e) => (
                  <li key={e.key} className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3">
                    <span className="w-36 shrink-0 text-sm text-text-2">
                      {e.kind === "due"
                        ? `Due ${time.format(e.start)}`
                        : `${time.format(e.start)} to ${time.format(e.end!)}`}
                    </span>
                    <span className="min-w-0">
                      <Link href={e.href} className="font-medium hover:underline">
                        {e.title}
                      </Link>
                      <span className="block text-sm text-muted">
                        {e.kind === "due" ? "Assignment. " : "Meeting. "}
                        {e.detail}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      <section aria-labelledby="feed-h" className="space-y-2 border-t border-border-subtle pt-6">
        <h2 id="feed-h" className="text-base font-semibold">
          See this in your own calendar
        </h2>
        <p className="text-sm text-text-2">
          Add a private address to Google Calendar, Outlook or Apple Calendar to see your meetings
          and due work there. It updates about once an hour.
        </p>
        <FeedLink on={Boolean(feed?.calendarTokenHash)} action={feedAction} />
      </section>
    </div>
  );
}
