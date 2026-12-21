import type { Metadata } from "next";
import Link from "next/link";
import { MeetingForm } from "@/components/meetings/meeting-form";
import { nextFullHour, utcToZoned } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Schedule a meeting" };

export default async function NewMeetingPage() {
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  // Default: the next full hour, in the person's own time zone.
  const next = nextFullHour();
  const { date, time } = utcToZoned(next, timeZone);
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/meetings" className="text-sm text-accent underline">
        Meetings
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Schedule a meeting</h1>
      <MeetingForm
        timeZones={Intl.supportedValuesOf("timeZone")}
        values={{
          title: "",
          date,
          time,
          durationMin: 30,
          timeZone,
          recurrence: "none",
          invitees: "",
          lobby: "uninvited",
          allowGuests: true,
          screenShare: "everyone",
          hasPasscode: false,
        }}
      />
    </div>
  );
}
