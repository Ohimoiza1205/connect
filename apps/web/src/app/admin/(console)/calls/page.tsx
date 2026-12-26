import type { Metadata } from "next";
import Link from "next/link";
import {
  Columns,
  Meter,
  RowBars,
  ShareLine,
  Spark,
  WeekMap,
  type Bar,
} from "@/components/admin/calls/charts";
import {
  CallFilters,
  CallTabs,
  changeText,
  dayName,
  measureText,
  Since,
} from "@/components/admin/calls/parts";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { count, Empty, PageTitle, Section, Status, Table, When } from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { ZONE_COOKIE } from "@/server/admin/audit-log";
import { callsPage } from "@/server/admin/calls";
import { callQuery, GROUP_KEYS, secondsOf, type GroupKey } from "@/server/ops/call-filter";
import { findings, lengthText } from "@/server/ops/call-findings";
import { callMinutes } from "@/server/ops/call-minutes";
import {
  bySteps,
  groupRows,
  MEASURE_KEYS,
  MEASURES,
  mostAtOnce,
  weekGrid,
  weekOf,
} from "@/server/ops/call-stats";
import { callsFor, directCalls, machines, mostPeople, stayCurve } from "@/server/ops/calls";

export const metadata: Metadata = { title: "Calls" };

const part = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "");

export default async function CallsPage({ searchParams }: PageProps<"/admin/calls">) {
  const { filter, zone, can } = await callsPage(searchParams);
  const c = await callsFor(filter, zone);
  const [minutes, machine, curve, crowd, direct] = await Promise.all([
    callMinutes(),
    machines(c.rows),
    stayCurve(c.rows),
    mostPeople(c.from, c.to),
    directCalls(c.from, c.to),
  ]);
  const { steps, weeks } = bySteps(c.rows, c.days, c.clock);
  const last = weeks ? "This week" : "Today";
  const isLast = (day: string) => day === (weeks ? weekOf(c.today) : c.today);
  const pace = weeks ? "Week by week" : "Day by day";
  // What the filter already says is no finding.
  const narrowed = GROUP_KEYS.some((k) => k !== "kind" && filter[k]) || filter.code !== "";
  const found = findings({ ...c, browsers: machine.browsers, minutes }).filter(
    (f) =>
      !Object.keys(f.show ?? {}).some((k) => filter[k as GroupKey]) &&
      !(narrowed && ["quiet", "few", "minutes"].includes(f.key)),
  );
  const once = mostAtOnce(c.rows, c.now);
  const history = (change: Record<string, string>) =>
    `/admin/calls/history${callQuery(filter, change)}`;
  const bars = (key: GroupKey): Bar[] =>
    groupRows(c.rows, key, c.days, c.clock, c.now).map((g) => ({
      key: g.key,
      label: g.label,
      value: g.rows.length,
      text: count(g.rows.length),
      href: history({ [key]: g.key }),
    }));
  const seconds = steps.map((d) => d.rows.reduce((n, r) => n + secondsOf(r, c.now), 0));
  const filtered = GROUP_KEYS.some((k) => filter[k]) || filter.code;
  return (
    <>
      <LiveRefresh seconds={60} />
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle title="Calls" />
      <CallTabs on="/admin/calls" filter={filter} />
      <CallFilters filter={filter} path="/admin/calls" />
      <Since since={c.since} from={c.from} cut={c.cut} />

      <div className="grid gap-x-8 gap-y-9 xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <Section title="Numbers" className="mt-0">
          <Table
            head={["Measure", "Now", ...(c.beforeKnown ? ["Time before", "Change"] : []), pace]}
            hideBelowXl={c.beforeKnown ? 4 : 2}
            label="Numbers"
          >
            {MEASURE_KEYS.map((key) => {
              const m = MEASURES[key];
              const now = m.of(c.rows, c.now);
              const before = c.beforeKnown ? m.of(c.before, c.now) : null;
              return (
                <tr key={key}>
                  <td className="whitespace-nowrap">{m.label}</td>
                  <td className="font-medium whitespace-nowrap tabular-nums">
                    {measureText(key, now)}
                  </td>
                  {c.beforeKnown ? (
                    <>
                      <td className="whitespace-nowrap tabular-nums">{measureText(key, before)}</td>
                      <td className="whitespace-nowrap text-text-2 tabular-nums">
                        {changeText(key, now, before)}
                      </td>
                    </>
                  ) : null}
                  <td className="max-xl:!hidden">
                    <Spark values={steps.map((d) => m.of(d.rows, c.now))} />
                  </td>
                </tr>
              );
            })}
          </Table>
        </Section>
        <Section title="What stands out" className="mt-0">
          {found.length === 0 ? (
            <Empty>
              {c.rows.length < 30
                ? "Nothing yet. Most of this needs at least 30 calls to be sure of."
                : "Nothing unusual."}
            </Empty>
          ) : (
            <ul className="rounded-lg border border-border-subtle text-sm">
              {found.map((f) => (
                <li
                  key={f.key}
                  className="flex items-start justify-between gap-4 border-border-subtle px-4 py-3 not-first:border-t"
                >
                  <div className="min-w-0">
                    <Status tone={f.tone}>
                      <span className="font-medium">{f.title}</span>
                    </Status>
                    <p className="pl-6 text-text-2">{f.detail}</p>
                  </div>
                  {f.show ? (
                    <Link
                      href={history(f.show)}
                      className="shrink-0 py-0.5 font-medium text-accent hover:underline"
                    >
                      Show<span className="sr-only"> the calls: {f.title}</span>
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title={pace}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Columns
            title="Calls"
            aside={`${count(c.rows.length)} in ${c.days.length} ${c.days.length === 1 ? "day" : "days"}`}
            columns={steps.map((d) => ({
              key: d.day,
              label: isLast(d.day) ? last : dayName(d.day),
              value: d.rows.length,
              text: count(d.rows.length),
              faint: isLast(d.day),
            }))}
          />
          <Columns
            title="Hours in calls"
            aside={lengthText(seconds.reduce((a, b) => a + b, 0))}
            unit={3600}
            columns={steps.map((d, i) => ({
              key: d.day,
              label: isLast(d.day) ? last : dayName(d.day),
              value: seconds[i]!,
              text: lengthText(seconds[i]!),
              faint: isLast(d.day),
            }))}
          />
        </div>
      </Section>

      {c.rows.length > 0 ? (
        <Section title="Patterns">
          <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            <WeekMap grid={weekGrid(c.rows, c.clock)} />
            <RowBars title="How they went" bars={bars("outcome")} />
            <RowBars title="Length" bars={bars("length")} />
            <RowBars title="People in a call" bars={bars("size")} />
            <RowBars title="How they ended" bars={bars("ending")} />
            <RowBars title="Kind of call" bars={bars("kind")} />
            <RowBars title="What was used" bars={bars("used")} />
            {curve.calls > 0 ? (
              <ShareLine
                title="Who is still there"
                aside={`${count(curve.calls)} ${curve.calls === 1 ? "call" : "calls"} of 3 or more people`}
                points={curve.points}
                ends={["Start", "End"]}
                label={(i) => `after ${i * 5}% of the call`}
              />
            ) : null}
            <RowBars
              title="Browsers"
              aside="People, and those with a bad connection"
              empty="Not known yet."
              bars={machine.browsers.slice(0, 8).map((b) => ({
                key: b.name,
                label: b.name,
                value: b.people,
                text: `${count(b.people)}, ${count(b.troubled)} bad`,
              }))}
            />
            <RowBars
              title="Devices"
              aside="People, and those with a bad connection"
              empty="Not known yet."
              bars={machine.devices.map((b) => ({
                key: b.name,
                label: b.name[0]!.toUpperCase() + b.name.slice(1),
                value: b.people,
                text: `${count(b.people)}, ${count(b.troubled)} bad`,
              }))}
            />
          </div>
        </Section>
      ) : null}

      <div className="grid gap-x-8 lg:grid-cols-2">
        <Section title="Load">
          <Table head={["Measure", "Most", "When"]} label="Load">
            {[
              <tr key="calls">
                <td>Most calls at once</td>
                <td className="font-medium tabular-nums">{once ? count(once.calls) : "0"}</td>
                <td>{once ? <When date={once.at} /> : null}</td>
              </tr>,
              filtered ? null : (
                <tr key="people">
                  <td>Most people at once</td>
                  <td className="font-medium tabular-nums">{crowd ? count(crowd.people) : ""}</td>
                  <td>{crowd ? <When date={crowd.at} /> : null}</td>
                </tr>
              ),
              <tr key="join">
                <td>Getting in, typically</td>
                <td className="font-medium tabular-nums">
                  {machine.joinMs === null ? "" : `${(machine.joinMs / 1000).toFixed(1)} sec`}
                </td>
                <td className="text-text-2">
                  {machine.joinSlow === null
                    ? ""
                    : `Slowest tenth: over ${(machine.joinSlow / 1000).toFixed(1)} sec`}
                </td>
              </tr>,
            ].filter((x) => x !== null)}
          </Table>
          <div className="mt-4 rounded-lg border border-border-subtle px-4 py-3 text-sm">
            <p className="mb-2 flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">Video minutes this month</span>
              <span className="text-text-2 tabular-nums">
                {count(minutes.used)}
                {minutes.limit
                  ? ` of ${count(minutes.limit)} (${part(minutes.used, minutes.limit)})`
                  : ", no limit"}
              </span>
            </p>
            {minutes.limit ? (
              <Meter
                part={minutes.used / minutes.limit}
                tone={
                  minutes.used >= minutes.limit * 0.85
                    ? "danger"
                    : minutes.used >= minutes.limit * 0.6
                      ? "warning"
                      : "accent"
                }
              />
            ) : null}
          </div>
        </Section>
        {filtered ? null : (
          <Section title="Direct calls">
            {direct.rang === 0 ? (
              <Empty>Nobody called anybody in this time.</Empty>
            ) : (
              <Table head={["What happened", "Calls", "Of all"]} label="Direct calls">
                {(
                  [
                    ["Rang", direct.rang],
                    ["Answered", direct.answered],
                    ["Declined", direct.declined],
                    ["Not answered, or stopped", direct.missed],
                  ] as const
                ).map(([label, n]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td className="font-medium tabular-nums">{count(n)}</td>
                    <td className="tabular-nums">{part(n, direct.rang)}</td>
                  </tr>
                ))}
              </Table>
            )}
            {direct.seconds !== null ? (
              <p className="mt-3 text-sm text-text-2">
                Picked up after {lengthText(direct.seconds)}, typically.
              </p>
            ) : null}
          </Section>
        )}
      </div>
      {can("view_operations") ? (
        <p className="mt-9 text-sm">
          <Link href="/admin/live" className="font-medium text-accent hover:underline">
            Calls going on now
          </Link>
        </p>
      ) : null}
    </>
  );
}
