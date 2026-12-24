import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { durationLabel } from "@/components/meetings/durations";
import { PickTime, type FreeDay } from "@/components/meetings/pick-time";
import { clock } from "@/lib/relative-time";
import { bookAction } from "@/server/actions/booking";
import { bookablePage, timesOf } from "@/server/meetings/booking";
import { utcToZoned } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Book a time" };

/** Someone else's booking page (D-083), in the time of whoever is looking. */
export default async function BookPage({ params }: { params: Promise<{ code: string }> }) {
  const { user } = await requireActiveUser();
  const { code } = await params;
  const page = await bookablePage(code, user.id);
  if (!page) notFound();
  const zone = user.timeZone ?? "UTC";
  const say = (d: Date, how: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { timeZone: zone, ...how }).format(d);
  const days = new Map<string, FreeDay>();
  for (const t of await timesOf(page)) {
    const key = utcToZoned(t, zone).date;
    let day = days.get(key);
    if (!day) {
      day = {
        key,
        weekday: say(t, { weekday: "short" }),
        date: say(t, { month: "short", day: "numeric" }),
        full: say(t, { weekday: "long", month: "long", day: "numeric" }),
        times: [],
      };
      days.set(key, day);
    }
    day.times.push({ at: t.toISOString(), label: clock(t, zone) });
  }
  const mine = page.userId === user.id;
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">{page.title}</h1>
        <p className="mt-1 text-text-2">
          {durationLabel(page.durationMin)} with {page.user.name}
          {zone === page.timeZone ? "" : ", in your time"}
        </p>
      </div>
      {mine ? (
        <p className="rounded-lg bg-surface px-4 py-3">
          This is what others see.{" "}
          <Link href="/meetings/booking" className="font-medium text-accent hover:underline">
            Change it
          </Link>
        </p>
      ) : null}
      {days.size === 0 ? (
        <p className="text-text-2">No free times right now.</p>
      ) : (
        <PickTime
          days={[...days.values()]}
          action={mine ? undefined : bookAction.bind(null, code)}
        />
      )}
    </div>
  );
}
