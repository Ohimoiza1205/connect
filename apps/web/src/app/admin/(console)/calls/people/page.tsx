import type { Metadata } from "next";
import { Columns, RowBars } from "@/components/admin/calls/charts";
import { CallFilters, CallTabs, dayName, Since } from "@/components/admin/calls/parts";
import { count, Empty, PageTitle, Section, Table } from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { cn } from "@/lib/cn";
import { ZONE_COOKIE } from "@/server/admin/audit-log";
import { callsPage } from "@/server/admin/calls";
import { callFilter } from "@/server/ops/call-filter";
import { weekOf } from "@/server/ops/call-stats";
import { callsFor, howOften, peoplePerDay, returning, spread } from "@/server/ops/calls";

export const metadata: Metadata = { title: "Who comes back to calls" };

const WEEKS = 10;
/** Light enough for the number on top. */
const SHADE = ["", "bg-accent/8", "bg-accent/16", "bg-accent/25", "bg-accent/35"];
const part = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "");

export default async function CallPeoplePage({ searchParams }: PageProps<"/admin/calls/people">) {
  const { filter, zone } = await callsPage(searchParams);
  // How far back is all that counts here: a person is not of one kind of call.
  const only = callFilter((k) =>
    k === "days" ? String(filter.days) : k === "from" || k === "to" ? filter[k] : "",
  );
  const c = await callsFor(only, zone, new Date(), false);
  const [weeks, perDay, s, often] = await Promise.all([
    returning(zone, c.today, WEEKS),
    peoplePerDay(c.from, c.to, zone),
    spread(c.from, c.to),
    howOften(c.from, c.to),
  ]);
  const known = new Map(perDay.map((d) => [d.day, d]));
  const columns = (key: "people" | "guests") =>
    c.days.map((day) => {
      const n = known.get(day)?.[key] ?? 0;
      return {
        key: day,
        label: day === c.today ? "Today" : dayName(day),
        value: n,
        text: count(n),
        faint: day === c.today,
      };
    });
  const thisWeek = weekOf(c.today);
  const weeksSince = (week: string) =>
    Math.round((Date.parse(thisWeek) - Date.parse(week)) / (7 * 86_400_000));
  return (
    <>
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle title="Calls" />
      <CallTabs on="/admin/calls/people" filter={only} />
      <CallFilters filter={only} path="/admin/calls/people" only="period" />
      <Since since={c.since} from={c.from} cut={c.cut} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Columns
          title="People with an account in calls"
          aside={`${count(s.active)} different ones`}
          columns={columns("people")}
        />
        <Columns title="Guests in calls" columns={columns("guests")} />
      </div>
      <div className="grid gap-x-8 xl:grid-cols-2">
        <Section title="How Connect spreads">
          <Table head={["In this time", "People", "Share"]} label="How Connect spreads">
            <tr>
              <td>First call was someone else&apos;s</td>
              <td className="font-medium tabular-nums">{count(s.brought)}</td>
              <td className="text-text-2">Brought in by a host</td>
            </tr>
            <tr>
              <td>Of those, came to another call</td>
              <td className="font-medium tabular-nums">{count(s.again)}</td>
              <td className="tabular-nums">{part(s.again, s.brought)}</td>
            </tr>
            <tr>
              <td>Of those brought in, now host themselves</td>
              <td className="font-medium tabular-nums">{count(s.hosted)}</td>
              <td className="tabular-nums">{part(s.hosted, s.brought)}</td>
            </tr>
            <tr>
              <td>Hosted for the first time</td>
              <td className="font-medium tabular-nums">{count(s.newHosts)}</td>
              <td className="text-text-2">Of {count(s.hosts)} who hosted</td>
            </tr>
            <tr>
              <td>Of those, hosted again on a later day</td>
              <td className="font-medium tabular-nums">{count(s.hostsAgain)}</td>
              <td className="tabular-nums">{part(s.hostsAgain, s.newHosts)}</td>
            </tr>
          </Table>
        </Section>
        <Section title="How often">
          <RowBars
            title="Calls for each person"
            aside="People"
            empty="Nobody yet."
            bars={often.map((o) => ({
              key: o.label,
              label: o.label,
              value: o.people,
              text: count(o.people),
            }))}
          />
        </Section>
      </div>
      <Section title="Back in later weeks" aside="By the week of their first call">
        {weeks.length === 0 ? (
          <Empty>Nobody yet.</Empty>
        ) : (
          <div
            role="region"
            aria-label="Back in later weeks"
            tabIndex={0}
            className="overflow-x-auto rounded-lg border border-border-subtle"
          >
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="bg-surface text-text-2">
                <tr className="[&>th]:h-10 [&>th]:px-3 [&>th]:font-medium [&>th]:whitespace-nowrap">
                  <th scope="col" className="text-left">
                    First call
                  </th>
                  <th scope="col">People</th>
                  {Array.from({ length: WEEKS - 1 }, (_, i) => (
                    <th key={i} scope="col">
                      {i === 0 ? "1 week later" : i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((w) => (
                  <tr
                    key={w.week}
                    className="border-t border-border-subtle [&>*]:h-10 [&>*]:px-3 [&>*]:whitespace-nowrap"
                  >
                    <th scope="row" className="text-left font-medium">
                      Week of {dayName(w.week)}
                    </th>
                    <td className="font-medium">{count(w.people)}</td>
                    {Array.from({ length: WEEKS - 1 }, (_, i) => {
                      const later = i + 1;
                      if (later > weeksSince(w.week)) return <td key={i} />;
                      const n = w.later.get(later) ?? 0;
                      const p = w.people ? n / w.people : 0;
                      return (
                        <td
                          key={i}
                          title={`${count(n)} of ${count(w.people)}${later === weeksSince(w.week) ? ", this week so far" : ""}`}
                          className={cn(SHADE[p > 0 ? Math.min(4, Math.ceil(p * 5)) : 0])}
                        >
                          {part(n, w.people)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
