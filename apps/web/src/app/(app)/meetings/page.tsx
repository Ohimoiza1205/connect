import { OnceForm } from "@/components/ui/once-form";
import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { JoinBox } from "@/components/meetings/join-box";
import { MeetingList } from "@/components/meetings/meeting-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { dayWord } from "@/lib/relative-time";
import { startInstantMeeting } from "@/server/actions/meetings";
import { db } from "@/server/db";
import { SLOW_DOWN } from "@/server/limits";
import { pastFor, upcomingFor } from "@/server/meetings/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Meetings" };

export default async function MeetingsPage({ searchParams }: PageProps<"/meetings">) {
  const { slow } = await searchParams;
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const [upcoming, past, cancelled] = await Promise.all([
    upcomingFor(user, now),
    pastFor(user, now),
    db().meeting.findMany({
      where: { hostId: user.id, status: "cancelled", kind: "scheduled" },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, title: true },
    }),
  ]);
  const listed = new Set(upcoming.map((m) => m.id));
  const over = past.filter((m) => !listed.has(m.id));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight lg:col-span-2">
        Meetings
      </h1>
      <section aria-label="Start or join" className="space-y-2.5 lg:order-2">
        <OnceForm action={startInstantMeeting}>
          <Button type="submit" size="lg" className="w-full">
            <AppIcon name="meetings" size={22} />
            New meeting
          </Button>
        </OnceForm>
        <Link
          href="/meetings/new"
          className={buttonVariants({ variant: "secondary", size: "lg", className: "w-full" })}
        >
          <AppIcon name="calendar" />
          Schedule
        </Link>
        <JoinBox />
        {slow ? <p role="alert">{SLOW_DOWN}</p> : null}
      </section>
      <div className="min-w-0 space-y-12">
        <section aria-labelledby="up-h">
          <h2 id="up-h" className="mb-4 text-lg font-semibold tracking-tight">
            Coming up
          </h2>
          {upcoming.length > 0 ? (
            <MeetingList meetings={upcoming} timeZone={timeZone} now={now} />
          ) : (
            <p className="text-text-2">Nothing planned. Schedule one, or start one now.</p>
          )}
        </section>
        {over.length > 0 ? (
          <section aria-labelledby="past-h">
            <h2 id="past-h" className="mb-2 text-lg font-semibold tracking-tight">
              Earlier
            </h2>
            <ul>
              {over.map((m) => (
                <li
                  key={m.id}
                  className="flex min-h-15 items-center gap-4 border-b border-border-subtle py-2"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/meetings/${m.id}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {m.title}
                    </Link>
                    <p className="text-sm text-text-2">
                      {day(m.at, now, timeZone)}, {m.isHost ? "you hosted" : `with ${m.hostName}`}
                    </p>
                  </div>
                  {m.boardId ? (
                    <Link
                      href={`/boards/${m.boardId}`}
                      className={buttonVariants({ variant: "ghost", className: "min-h-11 px-3" })}
                    >
                      <AppIcon name="boards" />
                      Whiteboard<span className="sr-only"> from {m.title}</span>
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {cancelled.length > 0 ? (
          <section aria-labelledby="cx-h">
            <h2 id="cx-h" className="mb-2 text-lg font-semibold tracking-tight">
              Cancelled
            </h2>
            <ul>
              {cancelled.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/meetings/${m.id}`}
                    className="flex min-h-11 items-center text-text-2 hover:underline"
                  >
                    {m.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}

function day(at: Date, now: Date, timeZone: string) {
  const w = dayWord(at, now, timeZone);
  return w[0]!.toUpperCase() + w.slice(1);
}
