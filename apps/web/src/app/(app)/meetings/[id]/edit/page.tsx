import { zoneChoices } from "@/lib/zones";
import type { Metadata } from "next";
import { BackLink } from "@/components/app/back-link";
import { notFound } from "next/navigation";
import Link from "next/link";
import { MeetingForm } from "@/components/meetings/meeting-form";
import { OneDateForm } from "@/components/meetings/one-date-form";
import { cn } from "@/lib/cn";
import { db } from "@/server/db";
import { PEOPLE_TO_PICK, peopleFor } from "@/server/home/people";
import { describeDay } from "@/server/meetings/format";
import { changedFrom, occurrencesOf } from "@/server/meetings/series";
import { utcToZoned } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Edit meeting" };

/** How far ahead a single date can be picked. */
const AHEAD_MS = 60 * 24 * 3_600_000;

export default async function EditMeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ only?: string }>;
}) {
  const [{ id }, { only }] = await Promise.all([params, searchParams]);
  const { user } = await requireActiveUser();
  // Only the host can edit, and only a scheduled meeting that is not cancelled (SEC-10).
  const m = await db().meeting.findFirst({
    where: { id, hostId: user.id, kind: "scheduled", status: "scheduled" },
    include: { invites: { orderBy: { createdAt: "asc" } }, changes: true },
  });
  if (!m || !m.startsAt) notFound();
  const named = m.invites.flatMap((i) => (i.byName && i.userId ? [i.userId] : []));
  const [people, picked] = await Promise.all([
    peopleFor(user, PEOPLE_TO_PICK),
    db().user.findMany({ where: { id: { in: named } }, select: { id: true, name: true } }),
  ]);
  const now = new Date();
  const repeats = m.recurrence !== "none";
  // A repeat is changed from its next date on, never from the day it once began.
  const from = repeats ? changedFrom(m, now) : m.startsAt;
  const { date, time } = utcToZoned(from ?? m.startsAt, m.timeZone);
  const dates = repeats
    ? occurrencesOf(m, now, new Date(now.getTime() + AHEAD_MS), 12).map((o) => ({
        day: o.day,
        label: describeDay(o.start, m.timeZone),
        durationMin: o.durationMin,
        ...utcToZoned(o.start, m.timeZone),
      }))
    : [];
  const one = Boolean(only) && dates.length > 0;
  return (
    <div className="max-w-2xl space-y-5">
      <BackLink href={`/meetings/${m.id}`}>Back to the meeting</BackLink>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Edit meeting</h1>
      {dates.length > 0 ? (
        <nav aria-label="What to change" className="flex flex-wrap gap-2">
          {[
            { href: `/meetings/${m.id}/edit`, label: "Every date", on: !one },
            { href: `/meetings/${m.id}/edit?only=1`, label: "Just one date", on: one },
          ].map((c) => (
            <Link
              key={c.href}
              href={c.href}
              replace
              aria-current={c.on ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-4 font-medium",
                c.on
                  ? "border-accent bg-accent-subtle text-accent"
                  : "border-border text-text-2 hover:bg-surface",
              )}
            >
              {c.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {one ? (
        <OneDateForm id={m.id} dates={dates} timeZone={m.timeZone} />
      ) : (
        <MeetingForm
          people={people}
          timeZones={zoneChoices(m.timeZone)}
          values={{
            id: m.id,
            title: m.title,
            date,
            time,
            durationMin: m.durationMin,
            timeZone: m.timeZone,
            recurrence: m.recurrence,
            invitees: m.invites.filter((i) => !i.byName).map((i) => i.email),
            picked,
            lobby: m.lobby,
            allowGuests: m.allowGuests,
            screenShare: m.screenShare,
            hasPasscode: Boolean(m.passcodeHash),
            changedDates: repeats
              ? m.changes
                  .filter((c) => c.day >= utcToZoned(now, m.timeZone).date)
                  .map((c) => c.day)
                  .sort()
                  .map((day) =>
                    new Intl.DateTimeFormat("en-US", {
                      month: "long",
                      day: "numeric",
                      timeZone: "UTC",
                    }).format(new Date(`${day}T12:00:00Z`)),
                  )
              : [],
          }}
        />
      )}
    </div>
  );
}
