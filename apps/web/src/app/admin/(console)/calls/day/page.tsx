import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Columns } from "@/components/admin/calls/charts";
import { CallTabs, kindLabel, OutcomeStatus } from "@/components/admin/calls/parts";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { count, Empty, LINK_BUTTON, PageTitle, Section, Table, When } from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ZONE_COOKIE } from "@/server/admin/audit-log";
import { callsPage } from "@/server/admin/calls";
import { utcToZoned, zonedToUtc } from "@/server/meetings/time";
import { addDays, callFilter, dayStart, outcomeOf, secondsOf } from "@/server/ops/call-filter";
import { dayText, lengthText } from "@/server/ops/call-findings";
import { lanes, mostAtOnce } from "@/server/ops/call-stats";
import { callsFor, peopleThrough } from "@/server/ops/calls";

export const metadata: Metadata = { title: "Calls of one day" };

/** A short call is drawn as short as it was, but can be pressed. This is how wide pressing needs. */
const PRESS_MS = 34 * 60_000;
const SLOT_MIN = 15;

export default async function CallDayPage({ searchParams }: PageProps<"/admin/calls/day">) {
  const { filter: asked, zone, one } = await callsPage(searchParams);
  const now = new Date();
  const today = utcToZoned(now, zone).date;
  const wanted = callFilter((k) => (k === "from" ? one("day") : "")).from || asked.to || today;
  const day = wanted > today ? today : wanted;
  const filter = callFilter((k) => (k === "from" || k === "to" ? day : ""));
  const eve = addDays(day, -1);
  const [c, dayBefore] = await Promise.all([
    callsFor(filter, zone, now, false),
    callsFor({ ...filter, from: eve, to: eve }, zone, now, false),
  ]);
  const start = dayStart(day, zone);
  const end = dayStart(addDays(day, 1), zone);
  // A call that began before midnight and went on belongs to both days.
  const over = dayBefore.rows.filter((r) => (r.endedAt ?? now) > start);
  const rows = [...c.rows, ...over];
  // The day is drawn from the first call on, in steps of three hours.
  const early = Math.min(...rows.map((r) => Math.max(r.startedAt.getTime(), start.getTime())));
  const firstHour = rows.length
    ? Math.floor(Number(utcToZoned(new Date(early), zone).time.slice(0, 2)) / 3) * 3
    : 0;
  const clock = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const hourAt = (h: number) =>
    (zonedToUtc(day, clock(h), zone) ?? new Date(start.getTime() + h * 3_600_000)).getTime();
  const begin = firstHour === 0 ? start.getTime() : hourAt(firstHour);
  const long = end.getTime() - begin;
  const at = (t: number) => Math.min(100, Math.max(0, ((t - begin) / long) * 100));
  const through = await peopleThrough(start, end);
  const tape = lanes(
    rows.map((r) => ({
      ...r,
      endedAt: new Date(Math.max((r.endedAt ?? now).getTime(), r.startedAt.getTime() + PRESS_MS)),
      row: r,
    })),
    now,
  );
  const hours = Array.from({ length: 8 }, (_, i) => i * 3)
    .filter((h) => h >= firstHour)
    .map((h) => ({ label: clock(h), left: at(hourAt(h)) }));
  const skipped = Math.round((begin - start.getTime()) / (SLOT_MIN * 60_000));
  const slots = Array.from({ length: Math.round(long / (SLOT_MIN * 60_000)) }, (_, n) => {
    const i = n + skipped;
    const people = Math.max(
      0,
      ...through.filter((p) => Math.floor((p.slot * 5) / SLOT_MIN) === i).map((p) => p.people),
    );
    return {
      key: String(i),
      label: utcToZoned(new Date(start.getTime() + i * SLOT_MIN * 60_000), zone).time,
      value: people,
      text: count(people),
    };
  });
  const once = mostAtOnce(rows, now);
  const link = (d: string) => `/admin/calls/day?day=${d}`;
  return (
    <>
      {day === today ? <LiveRefresh seconds={60} /> : null}
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle title="Calls" />
      <CallTabs on="/admin/calls/day" />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <Link href={link(addDays(day, -1))} className={LINK_BUTTON}>
          Day before
        </Link>
        {day < today ? (
          <Link href={link(addDays(day, 1))} className={LINK_BUTTON}>
            Next day
          </Link>
        ) : null}
        <form key={day} className="flex items-end gap-2">
          <label className="sr-only" htmlFor="day">
            Day
          </label>
          <TextInput
            id="day"
            name="day"
            type="date"
            max={today}
            defaultValue={day}
            className="h-9 w-44 text-sm max-md:h-11"
          />
          <Button type="submit" variant="secondary" size="sm" className="min-h-9 max-md:min-h-11">
            Show
          </Button>
        </form>
      </div>
      <Section
        title={day === today ? "Today" : dayText(day)}
        className="mt-0"
        aside={
          c.rows.length > 0
            ? `${count(c.rows.length)} ${c.rows.length === 1 ? "call" : "calls"}, ${lengthText(c.rows.reduce((n, r) => n + secondsOf(r, now), 0))} together, at most ${once?.calls} at once${over.length > 0 ? `, and ${over.length} from the day before` : ""}`
            : null
        }
      >
        {rows.length === 0 ? (
          <Empty>No calls on this day.</Empty>
        ) : (
          <>
            <div
              role="region"
              aria-label="Calls through the day"
              tabIndex={0}
              className="max-h-[70dvh] overflow-auto rounded-lg border border-border-subtle"
            >
              <div
                className="relative px-4 pt-8 pb-4"
                style={{ minWidth: `${((24 - firstHour) / 24) * 64}rem` }}
              >
                <div aria-hidden className="absolute inset-x-4 inset-y-0 text-xs text-muted">
                  {hours.map((h) => (
                    <span
                      key={h.label}
                      className="absolute inset-y-0 border-l border-border-subtle pt-1.5 pl-1.5"
                      style={{ left: `${h.left}%` }}
                    >
                      {h.label}
                    </span>
                  ))}
                  {day === today ? (
                    <span
                      className="absolute top-6 bottom-0 border-l-2 border-danger"
                      style={{ left: `${at(now.getTime())}%` }}
                    />
                  ) : null}
                </div>
                <ul className="relative space-y-1">
                  {tape.map((lane, i) => (
                    <li key={i} className="relative h-7">
                      {lane.map(({ row: r }) => {
                        const left = at(r.startedAt.getTime());
                        const width = at((r.endedAt ?? now).getTime()) - left;
                        const how = outcomeOf(r);
                        return (
                          <Fragment key={r.id}>
                            <Link
                              href={`/admin/calls/${r.id}`}
                              title={`${utcToZoned(r.startedAt, zone).time}, ${lengthText(secondsOf(r, now))}, ${r.people} ${r.people === 1 ? "person" : "people"}`}
                              className="peer absolute inset-y-0 min-w-6 rounded-[4px]"
                              style={{
                                left: `min(${left}%, calc(100% - 1.5rem))`,
                                width: `${width}%`,
                              }}
                            >
                              <span className="sr-only">
                                {kindLabel(r.kind)}, {lengthText(secondsOf(r, now))},{" "}
                                {r.people === 1 ? "1 person" : `${r.people} people`}
                              </span>
                            </Link>
                            {/* Apart from the link, so that a short call looks as short as it was. */}
                            <span
                              aria-hidden
                              className={cn(
                                "pointer-events-none absolute inset-y-0 min-w-[3px] overflow-hidden rounded-[4px] text-center text-xs leading-7 font-medium whitespace-nowrap peer-hover:brightness-90",
                                how === "trouble"
                                  ? "bg-danger text-white dark:text-black"
                                  : how === "alone" || how === "short"
                                    ? "bg-border-strong text-transparent"
                                    : "bg-accent text-on-accent",
                              )}
                              style={{ left: `${left}%`, width: `calc(${width}% - 1px)` }}
                            >
                              {width > 3 ? r.people : null}
                            </span>
                          </Fragment>
                        );
                      })}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-5 text-sm text-text-2">
              {(
                [
                  ["bg-accent", "People met, with how many"],
                  ["bg-danger", "Bad connection"],
                  ["bg-border-strong", "Nobody else came, or under a minute"],
                ] as const
              ).map(([colour, text]) => (
                <li key={text} className="flex items-center gap-2">
                  <span aria-hidden className={cn("size-3 rounded-[3px]", colour)} />
                  {text}
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>
      {through.length > 0 ? (
        <Section title="People in calls">
          <Columns title="Most in each quarter of an hour" columns={slots} />
        </Section>
      ) : null}
      {rows.length > 0 ? (
        <Section title="All of them">
          <Table
            head={["Started", "Length", "People", "Kind", "How it went"]}
            label="Calls of the day"
          >
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/admin/calls/${r.id}`} className="font-medium hover:underline">
                    <When date={r.startedAt} />
                  </Link>
                </td>
                <td className="tabular-nums">{lengthText(secondsOf(r, now))}</td>
                <td className="tabular-nums">{r.people}</td>
                <td>{kindLabel(r.kind)}</td>
                <td>
                  <OutcomeStatus outcome={outcomeOf(r)} />
                </td>
              </tr>
            ))}
          </Table>
        </Section>
      ) : null}
    </>
  );
}
