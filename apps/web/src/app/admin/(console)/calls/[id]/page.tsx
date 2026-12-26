import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Columns } from "@/components/admin/calls/charts";
import { CallTabs, kindLabel, OutcomeStatus } from "@/components/admin/calls/parts";
import { LiveRefresh } from "@/components/admin/live-refresh";
import {
  Fact,
  Facts,
  Notice,
  PageTitle,
  Section,
  Status,
  Table,
  When,
} from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { cn } from "@/lib/cn";
import { ZONE_COOKIE } from "@/server/admin/audit-log";
import { callsPage } from "@/server/admin/calls";
import { hadTrouble } from "@/server/calls/history-rules";
import { utcToZoned } from "@/server/meetings/time";
import { outcomeOf, secondsOf } from "@/server/ops/call-filter";
import { lengthText } from "@/server/ops/call-findings";
import { rank } from "@/server/ops/call-stats";
import { hostNames, oneCall } from "@/server/ops/calls";

export const metadata: Metadata = { title: "One call" };

const ENDING: Record<string, string> = {
  left: "Everyone left",
  host: "The host ended it for everyone",
  hangup: "One of them hung up",
  staff: "Ended from Admin",
};
/** Bars for the minutes: fewer than would touch, however long the call was. */
const MOST_BARS = 90;
const MOST_LANES = 60;

const title = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export default async function OneCallPage({
  params,
  searchParams,
}: PageProps<"/admin/calls/[id]">) {
  const { zone, can } = await callsPage(searchParams);
  const found = await oneCall((await params).id);
  if (!found) notFound();
  const { call: r, people, pulses, same, like } = found;
  const now = new Date();
  const seconds = secondsOf(r, now);
  const named = can("view_user_detail");
  const host = named ? (await hostNames([r.hostId])).get(r.hostId ?? "") : null;
  const time = (d: Date) => utcToZoned(d, zone).time;
  const start = r.startedAt.getTime();
  const long = Math.max(1000, seconds * 1000);
  const at = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - start) / long) * 100));

  // The minutes in even steps. A step shows the most there was in it.
  const first = Math.floor(start / 60_000);
  const minutes = Math.max(1, Math.ceil((start + long) / 60_000) - first);
  const step = Math.max(1, Math.ceil(minutes / MOST_BARS));
  const steps = Map.groupBy(pulses, (p) => Math.floor((p.at.getTime() / 60_000 - first) / step));
  const strip = (of: (p: (typeof pulses)[number]) => number) =>
    Array.from({ length: Math.ceil(minutes / step) }, (_, i) => {
      const n = Math.max(0, ...(steps.get(i) ?? []).map(of));
      return {
        key: String(i),
        label: time(new Date((first + i * step) * 60_000)),
        value: n,
        text: String(n),
      };
    });
  const strips = [
    ["People", strip((p) => p.people)],
    ["Cameras on", strip((p) => p.cameras)],
    ["Microphones on", strip((p) => p.mics)],
    ["People with a bad connection", strip((p) => p.weak)],
  ] as const;

  // Numbered, never named: who was in a call with whom is theirs.
  const numbers = { member: 0, guest: 0 };
  const lanes = people.map((p) => ({
    ...p,
    name:
      p.role === "host"
        ? "Host"
        : p.role === "guest"
          ? `Guest ${++numbers.guest}`
          : `${p.role === "cohost" ? "Co-host" : "Person"} ${++numbers.member}`,
    here: p.times.reduce((n, t) => n + ((t.to ?? now).getTime() - t.from.getTime()) / 1000, 0),
    trouble: hadTrouble(p),
  }));

  const longer = r.endedAt
    ? rank(
        seconds,
        like.map((l) => l.seconds),
      )
    : null;
  const used = [
    [r.boardMin, "whiteboard"],
    [r.screenMin, "shared screen"],
    [r.roomsMin, "breakout rooms"],
    [r.recordMin, "recording"],
  ] as const;
  return (
    <>
      {r.endedAt ? null : <LiveRefresh seconds={30} />}
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle title={kindLabel(r.kind)}>
        <When date={r.startedAt} />, {lengthText(seconds)}, {r.people}{" "}
        {r.people === 1 ? "person" : "people"}
      </PageTitle>
      <CallTabs on="/admin/calls/history" />
      {r.endedAt ? null : (
        <Notice tone="info">
          This call is going on.{" "}
          {can("view_operations") ? (
            <Link href="/admin/live" className="font-medium underline">
              Live calls
            </Link>
          ) : null}
        </Notice>
      )}
      <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-2">
        <Facts>
          <Fact label="How it went">
            <OutcomeStatus outcome={outcomeOf(r)} />
          </Fact>
          <Fact label="Host">
            {r.hostId === null ? (
              "Deleted account"
            ) : host ? (
              <Link href={`/admin/users/${r.hostId}`} className="font-medium hover:underline">
                {host}
              </Link>
            ) : (
              <span className="font-mono text-xs">{r.hostId}</span>
            )}
          </Fact>
          <Fact label="Code ends in">
            <span className="font-mono text-xs">{r.codeEnd}</span>
          </Fact>
          <Fact label="Began">
            <When date={r.startedAt} />
          </Fact>
          <Fact label="Ended">
            {r.endedAt ? (
              <>
                <When date={r.endedAt} />. {ENDING[r.ending ?? "left"]}
              </>
            ) : (
              "Not yet"
            )}
          </Fact>
          {r.plannedAt && r.plannedMin ? (
            <Fact label="Planned">
              <When date={r.plannedAt} />, {lengthText(r.plannedMin * 60)}
            </Fact>
          ) : null}
        </Facts>
        <Facts>
          <Fact label="Length">
            {lengthText(seconds)}
            {longer === null
              ? ""
              : `, longer than ${Math.round(longer * 100)}% of the ${like.length} before it of this kind`}
          </Fact>
          <Fact label="People">
            {r.people}
            {r.guests ? `, ${r.guests} of them ${r.guests === 1 ? "a guest" : "guests"}` : ""}. At
            most {r.peak} at once
          </Fact>
          <Fact label="Everyone's time">{lengthText(r.personSec)}</Fact>
          <Fact label="Host came">
            {r.hostWait === null
              ? "Never"
              : r.hostWait < 5
                ? "First"
                : `${lengthText(r.hostWait)} after the first person`}
          </Fact>
          <Fact label="Used">
            {used.some(([n]) => n > 0)
              ? title(
                  used
                    .filter(([n]) => n > 0)
                    .map(([n, what]) => `${what} for ${n} min`)
                    .join(", "),
                )
              : "Only sound and picture"}
          </Fact>
          <Fact label="Connection">
            {r.lost === 0 && r.troubled === 0
              ? "No breaks"
              : `Broke ${r.lost} ${r.lost === 1 ? "time" : "times"}, bad for ${r.troubled} of ${r.people}`}
          </Fact>
        </Facts>
      </div>

      {pulses.length > 0 ? (
        <Section title={step === 1 ? "Minute by minute" : `In steps of ${step} minutes`}>
          <div className="grid gap-4 lg:grid-cols-2">
            {strips
              .filter(([, columns], i) => i === 0 || columns.some((c) => c.value > 0))
              .map(([name, columns]) => (
                <Columns
                  key={name}
                  title={name}
                  aside={`At most ${Math.max(...columns.map((c) => c.value))}`}
                  columns={columns}
                />
              ))}
          </div>
        </Section>
      ) : r.endedAt && now.getTime() - r.endedAt.getTime() > 90 * 86_400_000 ? (
        <Section title="Minute by minute">
          <p className="text-sm text-text-2">The minutes of a call are kept for 90 days.</p>
        </Section>
      ) : null}

      <Section
        title="Who was there when"
        aside={people.length > MOST_LANES ? `The first ${MOST_LANES} of ${people.length}` : null}
      >
        <div className="rounded-lg border border-border-subtle text-sm">
          <ol>
            {lanes.slice(0, MOST_LANES).map((p) => (
              <li
                key={p.name}
                className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-4 border-border-subtle px-4 py-2 not-first:border-t md:grid-cols-[6rem_minmax(0,1fr)_5rem_16rem]"
              >
                <span className="font-medium">{p.name}</span>
                <span aria-hidden className="relative h-3 rounded-[3px] bg-surface">
                  {p.times.map((t, i) => (
                    <span
                      key={i}
                      title={`${time(t.from)} to ${t.to ? time(t.to) : "now"}`}
                      className={cn(
                        "absolute inset-y-0 min-w-[3px] rounded-[3px]",
                        p.trouble ? "bg-danger" : "bg-accent",
                      )}
                      style={{ left: `${at(t.from)}%`, width: `${at(t.to ?? now) - at(t.from)}%` }}
                    />
                  ))}
                </span>
                <span className="tabular-nums max-md:col-start-2">
                  <span className="sr-only">
                    {p.times
                      .map((t) => `${time(t.from)} to ${t.to ? time(t.to) : "now"}`)
                      .join(", ")}
                    :{" "}
                  </span>
                  {lengthText(p.here)}
                </span>
                <span className="text-text-2 max-md:col-start-2">
                  {p.trouble ? (
                    <Status tone="bad">
                      Broke {p.lost} {p.lost === 1 ? "time" : "times"}
                      {p.weakSec ? `, weak ${lengthText(p.weakSec)}` : ""}
                    </Status>
                  ) : p.browser ? (
                    `${p.browser}, ${p.device ?? "unknown"}`
                  ) : (
                    ""
                  )}
                </span>
              </li>
            ))}
          </ol>
          <p
            aria-hidden
            className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 border-t border-border-subtle px-4 py-2 text-xs text-muted md:grid-cols-[6rem_minmax(0,1fr)_5rem_16rem]"
          >
            <span />
            <span className="flex justify-between">
              <span>{time(r.startedAt)}</span>
              <span>{r.endedAt ? time(r.endedAt) : "Now"}</span>
            </span>
          </p>
        </div>
      </Section>

      {same.length > 1 ? (
        <Section title="This meeting's other calls">
          <Table head={["Started", "Length", "People", "How it went"]} label="Other calls">
            {same
              .filter((s) => s.id !== r.id)
              .map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link href={`/admin/calls/${s.id}`} className="font-medium hover:underline">
                      <When date={s.startedAt} />
                    </Link>
                  </td>
                  <td className="tabular-nums">{lengthText(secondsOf(s, now))}</td>
                  <td className="tabular-nums">{s.people}</td>
                  <td>
                    <OutcomeStatus outcome={outcomeOf(s)} />
                  </td>
                </tr>
              ))}
          </Table>
        </Section>
      ) : null}
    </>
  );
}
