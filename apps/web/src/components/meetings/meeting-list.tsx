import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { clock, dayWord } from "@/lib/relative-time";
import { repeatLabel } from "@/server/meetings/format";
import type { UpcomingMeeting } from "@/server/meetings/service";

/** Upcoming meetings under the day they are on, in the viewer's own time zone. */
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
    <ol className="space-y-7">
      {[...days.entries()].map(([day, list]) => (
        <li key={day}>
          <h3 className="font-semibold">{day}</h3>
          <ul className="mt-1">
            {list.map((m) => {
              const end = new Date(m.start.getTime() + m.durationMin * 60_000);
              const live = m.start <= now && end > now;
              const facts = [
                m.isHost ? "You are the host" : `With ${m.hostName}`,
                m.inviteCount > 0 ? `${m.inviteCount} invited` : "",
                m.recurrence !== "none" ? `repeats ${repeatLabel(m.recurrence)}` : "",
              ].filter(Boolean);
              return (
                <li
                  key={m.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-border-subtle py-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_auto]"
                >
                  <p
                    className={cn(
                      "text-sm font-medium tabular-nums max-sm:col-start-1",
                      live ? "text-accent" : "text-text-2",
                    )}
                  >
                    {m.kind === "instant"
                      ? `Started ${clock(m.start, timeZone)}`
                      : live
                        ? `Now, until ${clock(end, timeZone)}`
                        : clock(m.start, timeZone)}
                  </p>
                  <div className="min-w-0 max-sm:col-start-1">
                    <p className="truncate font-medium">
                      <Link href={`/meetings/${m.id}`} className="hover:underline">
                        {m.title}
                      </Link>
                    </p>
                    <p className="truncate text-sm text-text-2">{facts.join(", ")}</p>
                  </div>
                  <Link
                    href={`/m/${m.code}`}
                    className={buttonVariants({
                      variant: live ? "primary" : "secondary",
                      className: "h-11 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1",
                    })}
                  >
                    {m.isHost && m.kind !== "instant" ? "Start" : "Join"}
                    <span className="sr-only"> {m.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
