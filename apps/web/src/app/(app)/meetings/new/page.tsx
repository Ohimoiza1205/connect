import { zoneChoices } from "@/lib/zones";
import type { Metadata } from "next";
import { BackLink } from "@/components/app/back-link";
import { PlannedForm } from "@/components/meetings/planned-form";
import { PEOPLE_TO_PICK, peopleFor } from "@/server/home/people";
import { nextFullHour, utcToZoned, zonedToUtc } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Schedule a meeting" };

export default async function NewMeetingPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[]; time?: string | string[] }>;
}) {
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  // Default: the next full hour, in the person's own time zone.
  const next = utcToZoned(nextFullHour(), timeZone);
  // Pressing an empty time in the calendar brings that time along.
  const [asked, people] = await Promise.all([searchParams, peopleFor(user, PEOPLE_TO_PICK)]);
  const ok =
    typeof asked.date === "string" &&
    typeof asked.time === "string" &&
    zonedToUtc(asked.date, asked.time, timeZone) !== null;
  const { date, time } = ok ? (asked as { date: string; time: string }) : next;
  return (
    <div className="max-w-2xl space-y-5">
      <BackLink href="/meetings">Meetings</BackLink>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Schedule a meeting
      </h1>
      <PlannedForm
        people={people}
        timeZones={zoneChoices(timeZone)}
        values={{
          keep: { me: user.id, fresh: ok ? "date time" : "" },
          title: "",
          date,
          time,
          durationMin: 30,
          timeZone,
          recurrence: "none",
          invitees: [],
          picked: [],
          lobby: "uninvited",
          allowGuests: true,
          screenShare: "everyone",
          hasPasscode: false,
        }}
      />
    </div>
  );
}
