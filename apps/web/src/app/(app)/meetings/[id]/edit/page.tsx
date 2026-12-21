import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MeetingForm } from "@/components/meetings/meeting-form";
import { db } from "@/server/db";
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
  const { date, time } = utcToZoned(m.startsAt, m.timeZone);
  return (
    <div className="max-w-2xl space-y-6">
      <Link href={`/meetings/${m.id}`} className="text-sm text-accent underline">
        Back to the meeting
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Edit meeting</h1>
      <MeetingForm
        timeZones={Intl.supportedValuesOf("timeZone")}
        values={{
          id: m.id,
          title: m.title,
          date,
          time,
          durationMin: m.durationMin,
          timeZone: m.timeZone,
          recurrence: m.recurrence,
          invitees: m.invites.map((i) => i.email).join("\n"),
          lobby: m.lobby,
          allowGuests: m.allowGuests,
          screenShare: m.screenShare,
          hasPasscode: Boolean(m.passcodeHash),
        }}
      />
    </div>
  );
}
