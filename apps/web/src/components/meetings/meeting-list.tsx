import Link from "next/link";
import { Badge } from "@/components/site/page";
import { repeatLabel } from "@/server/meetings/format";
import type { UpcomingMeeting } from "@/server/meetings/service";

function dayLabel(date: Date, timeZone: string, now: Date) {
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  if (fmt(date) === fmt(now)) return "Today";
  if (fmt(date) === fmt(new Date(now.getTime() + 86_400_000))) return "Tomorrow";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

/** Upcoming meetings, in the viewer's own time zone. */
export function MeetingList({
  meetings,
  timeZone,
  now = new Date(),
  empty,
}: {
  meetings: UpcomingMeeting[];
  timeZone: string;
  now?: Date;
  empty: React.ReactNode;
}) {
  if (meetings.length === 0) return <div className="py-6 text-text-2">{empty}</div>;
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
  return (
    <ul className="divide-y divide-border-subtle">
      {meetings.map((m) => {
        const end = new Date(m.start.getTime() + m.durationMin * 60_000);
        const live = m.start <= now && end > now;
        return (
          <li key={`${m.id}-${m.start.getTime()}`} className="flex items-center gap-4 py-3">
            <div className="w-24 shrink-0 text-sm">
              <p className="font-semibold">
                {m.kind === "instant" ? "Started" : time.format(m.start)}
              </p>
              <p className="text-muted">
                {m.kind === "instant" ? time.format(m.start) : dayLabel(m.start, timeZone, now)}
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                <Link href={`/meetings/${m.id}`} className="hover:underline">
                  {m.title}
                </Link>
              </p>
              <p className="truncate text-sm text-muted">
                {m.isHost ? "You are the host" : `Host: ${m.hostName}`}
                {m.inviteCount > 0 ? `, ${m.inviteCount} invited` : ""}
                {m.recurrence !== "none" ? `, repeats ${repeatLabel(m.recurrence)}` : ""}
              </p>
            </div>
            {live ? <Badge tone="success">Now</Badge> : null}
            <Link
              href={`/m/${m.code}`}
              className="inline-flex h-8 items-center rounded-md border border-border-strong bg-raised px-3 text-sm font-medium hover:bg-surface"
            >
              {m.isHost ? "Start" : "Join"}
              <span className="sr-only"> {m.title}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
