import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { buttonVariants } from "@/components/ui/button";
import { clock, dayWord } from "@/lib/relative-time";
import { repeatLabel } from "@/server/meetings/format";
import type { UpcomingMeeting } from "@/server/meetings/service";

const facts = (m: UpcomingMeeting) =>
  [
    m.isHost ? "You are the host" : `With ${m.hostName}`,
    m.inviteCount > 0 ? `${m.inviteCount} invited` : "",
    m.recurrence !== "none" ? `repeats ${repeatLabel(m.recurrence)}` : "",
  ]
    .filter(Boolean)
    .join(", ");

/** One meeting that can be entered now: people are in it, or its time has come. */
export function NowRow({
  meeting: m,
  people,
  timeZone,
  now,
}: {
  meeting: UpcomingMeeting;
  people: number;
  timeZone: string;
  now: Date;
}) {
  const end = new Date(m.start.getTime() + m.durationMin * 60_000);
  const when =
    people > 0
      ? `${people} ${people === 1 ? "person" : "people"} in it now`
      : m.start > now
        ? `Starts at ${clock(m.start, timeZone)}`
        : `Now, until ${clock(end, timeZone)}`;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <Link
          href={`/meetings/${m.id}`}
          className="text-lg font-semibold wrap-anywhere hover:underline"
        >
          {m.title}
        </Link>
        <p className="text-text-2">
          <span className="font-medium text-accent">{when}</span>, {facts(m).toLowerCase()}
        </p>
      </div>
      <Link href={`/m/${m.code}`} className={buttonVariants({ size: "lg", className: "px-7" })}>
        {m.isHost && people === 0 ? "Start" : "Join"}
        <span className="sr-only"> {m.title}</span>
      </Link>
    </li>
  );
}

/**
 * What is planned, under one another by day, in the viewer's own time zone. A meeting that is
 * days away has no Join button: the whole row opens it.
 */
export function MeetingList({
  meetings,
  timeZone,
  now,
}: {
  meetings: UpcomingMeeting[];
  timeZone: string;
  now: Date;
}) {
  const days = new Map<string, UpcomingMeeting[]>();
  for (const m of meetings) {
    const word = dayWord(m.start, now, timeZone);
    const day = word[0]!.toUpperCase() + word.slice(1);
    days.set(day, [...(days.get(day) ?? []), m]);
  }
  return (
    <ol className="divide-y divide-border-subtle border-y border-border-subtle">
      {[...days.entries()].map(([day, list]) => (
        <li key={day} className="grid gap-x-6 py-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
          <h3 className="pt-2 font-semibold sm:pt-3">{day}</h3>
          <ul>
            {list.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/meetings/${m.id}`}
                  className="-mx-3 flex min-h-15 items-center gap-4 rounded-md px-3 py-2 hover:bg-surface tight:flex-wrap tight:gap-y-0"
                >
                  <span className="w-19 shrink-0 font-medium text-text-2 tabular-nums">
                    {clock(m.start, timeZone)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium wrap-anywhere">{m.title}</span>
                    <span className="block text-sm text-text-2">{facts(m)}</span>
                  </span>
                  <AppIcon name="chevronRight" className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
