import { OnceForm } from "@/components/ui/once-form";
import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { AutoRefresh } from "@/components/messages/forms";
import { JoinBox } from "@/components/meetings/join-box";
import { MeetingList, NowRow, PastList } from "@/components/meetings/meeting-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { clock } from "@/lib/relative-time";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { endEmptyMeetings, startInstantMeeting, startPractice } from "@/server/actions/meetings";
import { db } from "@/server/db";
import { whoIsHere } from "@/server/calls/presence";
import { SLOW_DOWN } from "@/server/limits";
import { cameTo, facesFor } from "@/server/meetings/faces";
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
  // Now: people are in it, or it is its time (a quarter of an hour before counts too).
  const soon = (m: (typeof upcoming)[number]) =>
    m.kind !== "instant" && m.start.getTime() - now.getTime() <= 15 * 60_000;
  const near = upcoming.filter((m) => m.kind === "instant" || soon(m)).slice(-30);
  const people = new Map(
    await Promise.all(near.map(async (m) => [m.id, (await whoIsHere(m)).people] as const)),
  );
  const current = near
    .filter((m) => soon(m) || people.get(m.id)! > 0)
    .sort((a, b) => people.get(b.id)! - people.get(a.id)!);
  // Started with one press and left: still open for whoever has the link.
  const empty = near.filter((m) => m.kind === "instant" && people.get(m.id) === 0).reverse();
  const later = upcoming.filter((m) => m.kind !== "instant" && !soon(m));
  const listed = new Set(upcoming.map((m) => m.id));
  const over = past.filter((m) => m.day || !listed.has(m.id));
  const [faces, came] = await Promise.all([
    facesFor(user, [...current, ...later]),
    cameTo(
      user.id,
      over.filter((m) => m.isHost).map((m) => ({ meetingId: m.id, day: m.day })),
    ),
  ]);
  return (
    <div>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Meetings</h1>
      <AutoRefresh ms={30_000} />
      <section
        aria-label="Start or join"
        className="mt-5 grid grid-cols-2 items-center gap-2.5 lg:grid-cols-[auto_auto_minmax(0,24rem)] tight:grid-cols-1"
      >
        <OnceForm action={startInstantMeeting}>
          <Button type="submit" size="lg" className="w-full max-sm:px-2 lg:px-7">
            <AppIcon name="meetings" size={22} />
            New meeting
          </Button>
        </OnceForm>
        <Link
          href="/meetings/new"
          className={buttonVariants({
            variant: "secondary",
            size: "lg",
            className: "w-full max-sm:px-2 lg:px-7",
          })}
        >
          <AppIcon name="calendar" />
          Schedule
        </Link>
        <div className="max-lg:col-span-full">
          <JoinBox />
        </div>
        <div className="col-span-full flex flex-wrap gap-x-7">
          <OnceForm action={startPractice}>
            <button type="submit" className="min-h-11 font-medium text-accent hover:underline">
              Practice call
            </button>
          </OnceForm>
          {user.isMinor ? null : (
            <Link
              href="/meetings/booking"
              className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
            >
              Let others book time with you
            </Link>
          )}
        </div>
        {slow ? (
          <p role="alert" className="col-span-full">
            {SLOW_DOWN}
          </p>
        ) : null}
      </section>
      <div className="mt-10 space-y-12">
        {current.length > 0 ? (
          <section aria-labelledby="now-h">
            <h2 id="now-h" className="text-lg font-semibold tracking-tight">
              Now
            </h2>
            <ul className="divide-y divide-border-subtle">
              {current.map((m) => (
                <NowRow
                  key={m.id}
                  meeting={m}
                  people={people.get(m.id)!}
                  faces={faces.get(m.id)}
                  timeZone={timeZone}
                  now={now}
                />
              ))}
            </ul>
          </section>
        ) : null}
        {empty.length > 0 ? (
          <details className="group rounded-lg bg-surface px-4">
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 font-medium">
              <span className="flex-1">
                {empty.length === 1
                  ? "A meeting you started is still open"
                  : `${empty.length} meetings you started are still open`}
              </span>
              <AppIcon name="chevronRight" className="text-muted group-open:rotate-90" />
            </summary>
            <p className="text-text-2">
              Nobody is in {empty.length === 1 ? "it" : "them"}. The link works until you end it.
            </p>
            <ul className="mt-2 divide-y divide-border-subtle">
              {empty.map((m) => (
                <li key={m.id} className="flex min-h-13 items-center gap-4">
                  <Link href={`/meetings/${m.id}`} className="min-w-0 flex-1 hover:underline">
                    Started at {clock(m.start, timeZone)}
                    <span className="sr-only">, {m.title}</span>
                  </Link>
                  <Link
                    href={`/m/${m.code}`}
                    className="inline-flex min-h-11 items-center px-2 font-medium text-accent hover:underline"
                  >
                    Go back in<span className="sr-only"> to {m.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="py-3">
              <ConfirmDelete
                action={endEmptyMeetings.bind(
                  null,
                  empty.map((m) => m.id),
                )}
                label={empty.length === 1 ? "End it" : "End them all"}
                question={
                  empty.length === 1 ? "End this meeting?" : `End these ${empty.length} meetings?`
                }
                verb="End"
                doing="Ending"
                failure="They were not ended."
                className={buttonVariants({ variant: "secondary", className: "min-h-11" })}
              >
                {empty.length === 1 ? "End it" : "End them all"}
              </ConfirmDelete>
            </div>
          </details>
        ) : null}
        <section aria-labelledby="up-h">
          <h2 id="up-h" className="mb-3 text-lg font-semibold tracking-tight">
            Coming up
          </h2>
          {later.length > 0 ? (
            <MeetingList meetings={later} faces={faces} timeZone={timeZone} now={now} />
          ) : (
            <p className="text-text-2">Nothing planned.</p>
          )}
        </section>
        {over.length > 0 ? (
          <section aria-labelledby="past-h">
            <h2 id="past-h" className="mb-2 text-lg font-semibold tracking-tight">
              Earlier
            </h2>
            <PastList meetings={over} came={came} timeZone={timeZone} now={now} />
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
