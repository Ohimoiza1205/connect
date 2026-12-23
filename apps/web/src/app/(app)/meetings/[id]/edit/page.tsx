import { zoneChoices } from "@/lib/zones";
import type { Metadata } from "next";
import { BackLink } from "@/components/app/back-link";
import { notFound } from "next/navigation";
import { MeetingForm } from "@/components/meetings/meeting-form";
import { db } from "@/server/db";
import { PEOPLE_TO_PICK, peopleFor } from "@/server/home/people";
import { utcToZoned } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Edit meeting" };

export default async function EditMeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireActiveUser();
  // Only the host can edit, and only a scheduled meeting that is not cancelled (SEC-10).
  const m = await db().meeting.findFirst({
    where: { id, hostId: user.id, kind: "scheduled", status: "scheduled" },
    include: { invites: { orderBy: { createdAt: "asc" } } },
  });
  if (!m || !m.startsAt) notFound();
  const named = m.invites.flatMap((i) => (i.byName && i.userId ? [i.userId] : []));
  const [people, picked] = await Promise.all([
    peopleFor(user, PEOPLE_TO_PICK),
    db().user.findMany({ where: { id: { in: named } }, select: { id: true, name: true } }),
  ]);
  const { date, time } = utcToZoned(m.startsAt, m.timeZone);
  return (
    <div className="max-w-2xl space-y-5">
      <BackLink href={`/meetings/${m.id}`}>Back to the meeting</BackLink>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Edit meeting</h1>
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
        }}
      />
    </div>
  );
}
