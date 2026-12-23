import type { Metadata } from "next";
import Link from "next/link";
import { MeetingList } from "@/components/meetings/meeting-list";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/server/db";
import { upcomingFor } from "@/server/meetings/service";
import { SLOW_DOWN } from "@/server/limits";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Meetings" };

export default async function MeetingsPage({ searchParams }: PageProps<"/meetings">) {
  const { slow } = await searchParams;
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  const [upcoming, cancelled] = await Promise.all([
    upcomingFor(user),
    db().meeting.findMany({
      where: { hostId: user.id, status: "cancelled", kind: "scheduled" },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { id: true, title: true, updatedAt: true },
    }),
  ]);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Meetings</h1>
        <Link href="/meetings/new" className={buttonVariants()}>
          Schedule a meeting
        </Link>
      </div>
      {slow ? <p role="alert">{SLOW_DOWN}</p> : null}
      <section aria-labelledby="up-h">
        <h2 id="up-h" className="text-base font-semibold">
          Upcoming
        </h2>
        <MeetingList meetings={upcoming} timeZone={timeZone} empty={<p>No upcoming meetings.</p>} />
      </section>
      {cancelled.length > 0 ? (
        <section aria-labelledby="cx-h">
          <h2 id="cx-h" className="text-base font-semibold">
            Recently cancelled
          </h2>
          <ul className="mt-2 divide-y divide-border-subtle text-sm">
            {cancelled.map((m) => (
              <li key={m.id} className="py-2">
                <Link href={`/meetings/${m.id}`} className="hover:underline">
                  {m.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-sm text-muted">
        Past meetings and recordings will appear here once calls are live.
      </p>
    </div>
  );
}
