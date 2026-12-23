import Link from "next/link";
import { Avatar } from "@/components/app/avatar";
import { cn } from "@/lib/cn";
import { pairFor } from "@/lib/person-colour";
import { withPeople } from "@/lib/with-people";
import type { Face, Faces } from "@/server/meetings/faces";
import { buttonVariants } from "@/components/ui/button";
import { clock, dayWord } from "@/lib/relative-time";
import { repeatLabel } from "@/server/meetings/format";
import type { PastMeeting, UpcomingMeeting } from "@/server/meetings/service";

const withWho = (f: Faces | undefined) =>
  f?.count
    ? `With ${withPeople(
        f.shown.map((x) => x.name),
        f.count,
      )}`
    : "";

/** "Tom can't come": what the host has to know before anything else about it. */
const awayText = (f: Faces | undefined) =>
  !f?.away.length
    ? ""
    : f.away.length === f.count && f.count > 1
      ? "nobody you asked can come"
      : `${withPeople(f.away)} can't come`;

const facts = (m: UpcomingMeeting, faces: Faces | undefined) =>
  [
    withWho(faces) || (m.isHost ? "Nobody asked yet" : `With ${m.hostName}`),
    m.recurrence !== "none" ? repeatLabel(m.recurrence) : "",
    m.away ? "you said you can't come" : awayText(faces),
  ]
    .filter(Boolean)
    .join(", ");

/** The people of a meeting, one over the other. Their names are written beside them. */
export function FaceRow({ faces, className }: { faces: Face[]; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex shrink-0", className)}>
      {faces.map((f, i) => (
        <Avatar
          key={`${f.id} ${i}`}
          id={f.id}
          name={f.name}
          size={34}
          className={cn("ring-2 ring-bg", i > 0 && "-ml-2")}
        />
      ))}
    </span>
  );
}

/** One meeting that can be entered now: people are in it, or its time has come. */
export function NowRow({
  meeting: m,
  people,
  faces,
  timeZone,
  now,
}: {
  meeting: UpcomingMeeting;
  faces: Faces | undefined;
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
          <span className="font-medium text-accent">{when}</span>
          {faces?.count ? `, ${withWho(faces).replace("With", "with")}` : ""}
        </p>
      </div>
      <Link href={`/m/${m.code}`} className={buttonVariants({ size: "lg", className: "px-7" })}>
        {m.isHost && people === 0 ? "Start" : "Join"}
        <span className="sr-only"> {m.title}</span>
      </Link>
    </li>
  );
}

/** The line beside a meeting is as long as the meeting: an hour is twice half an hour. */
const lineHeight = (min: number) => `${Math.min(7, Math.max(1.5, (min / 60) * 3.5))}rem`;

/**
 * What is planned, under one another by day, in the viewer's own time zone. A meeting that is
 * days away has no Join button: the whole row opens it.
 */
export function MeetingList({
  meetings,
  faces,
  timeZone,
  now,
}: {
  meetings: UpcomingMeeting[];
  faces: Map<string, Faces>;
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
          <h3 className="pt-2 font-semibold sm:pt-4">{day}</h3>
          <ul>
            {list.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/meetings/${m.id}`}
                  className="-mx-3 flex min-h-16 items-stretch gap-4 rounded-md px-3 py-2 hover:bg-surface"
                >
                  <span className="w-19 shrink-0 pt-2 font-medium text-text-2 tabular-nums tight:w-auto">
                    {clock(m.start, timeZone)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-1 shrink-0 self-start rounded-full"
                    style={{
                      height: lineHeight(m.durationMin),
                      marginTop: "0.35rem",
                      background: `var(--pair-${pairFor(faces.get(m.id)?.shown[0]?.id ?? m.id)}-fg)`,
                    }}
                  />
                  <span className="min-w-0 flex-1 pt-2">
                    <span className="block font-medium wrap-anywhere">{m.title}</span>
                    <span className="block text-sm wrap-anywhere text-text-2">
                      {facts(m, faces.get(m.id))}
                    </span>
                  </span>
                  <FaceRow
                    faces={faces.get(m.id)?.shown ?? []}
                    className="self-start pt-1.5 max-sm:hidden"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Meetings that are over, by what is left of them: the drawing, or who was there. */
export function PastList({
  meetings,
  came,
  timeZone,
  now,
}: {
  meetings: PastMeeting[];
  /** Who came, by meeting and day, for the ones this person hosted. */
  came: Map<string, Face[]>;
  timeZone: string;
  now: Date;
}) {
  return (
    <ul className="divide-y divide-border-subtle border-y border-border-subtle">
      {meetings.map((m) => {
        const there = m.isHost
          ? (came.get(`${m.id} ${m.day ?? ""}`) ?? [])
          : [{ id: m.hostId, name: m.hostName }];
        const word = dayWord(m.at, now, timeZone);
        const who = there.length
          ? `with ${withPeople(there.map((p) => p.name))}`
          : m.guests
            ? "with guests"
            : "nobody else came";
        return (
          <li key={m.key}>
            <Link
              href={`/meetings/${m.id}${m.day ? `#day-${m.day}` : ""}`}
              className="-mx-3 flex min-h-20 items-center gap-4 rounded-md px-3 py-2.5 hover:bg-surface"
            >
              <span className="grid h-15 w-20 shrink-0 place-items-center">
                {m.board ? (
                  // Drawn by our own server for this person; the image component would copy it.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/boards/${m.board.id}/picture?v=${new Date(m.board.editedAt).getTime()}`}
                    alt=""
                    loading="lazy"
                    className="size-full rounded-md border border-border bg-white object-contain"
                  />
                ) : there.length ? (
                  <FaceRow faces={there.slice(0, 3)} />
                ) : (
                  <span aria-hidden="true" className="h-px w-8 bg-border" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium wrap-anywhere">{m.title}</span>
                <span className="block text-sm wrap-anywhere text-text-2">
                  {word[0]!.toUpperCase() + word.slice(1)}
                  {`, ${clock(m.at, timeZone)}, ${who}`}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
