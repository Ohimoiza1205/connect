import Link from "next/link";
import { Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  callQuery,
  filterWords,
  GROUPS,
  PERIODS,
  type CallFilter,
  type GroupKey,
  type Outcome,
} from "@/server/ops/call-filter";
import { lengthText } from "@/server/ops/call-findings";
import type { MeasureKey } from "@/server/ops/call-stats";
import { MEASURES } from "@/server/ops/call-stats";
import { count, Status, Tabs, When, type Tone } from "../ui";

export const CALL_PAGES = [
  ["/admin/calls", "Overview"],
  ["/admin/calls/history", "History"],
  ["/admin/calls/day", "One day"],
  ["/admin/calls/compare", "Compare"],
  ["/admin/calls/people", "Who comes back"],
] as const;

/** The pages about calls. What is looked at stays the same from one to the next. */
export function CallTabs({ on, filter }: { on: string; filter?: CallFilter }) {
  return (
    <Tabs
      label="Calls"
      tabs={CALL_PAGES.map(([href, label]) => ({
        href: href + (filter ? callQuery(filter) : ""),
        label,
        on: href === on,
      }))}
    />
  );
}

const PERIOD: Record<number, string> = { 7: "7 days", 30: "30 days", 90: "90 days", 365: "A year" };
const FIELDS: GroupKey[] = ["kind", "outcome", "length", "size", "used", "weekday", "hour"];

/** Which calls: how far back in one press, everything else behind Filter. */
export function CallFilters({
  filter,
  path,
  keep = {},
  only,
}: {
  filter: CallFilter;
  path: string;
  /** What else this page has in its address. */
  keep?: Record<string, string>;
  /** Just how far back: for pages about people, whom a kind of call does not describe. */
  only?: "period";
}) {
  const words = only ? [] : filterWords(filter);
  const link = (change: Record<string, string | number>) =>
    path + callQuery(filter, { ...keep, ...change });
  return (
    <div className="mb-6 flex flex-wrap items-start gap-x-3 gap-y-3 text-sm">
      <nav
        aria-label="How far back"
        className="flex overflow-hidden rounded-md border border-border-strong"
      >
        {PERIODS.map((d) => {
          const on = !filter.from && filter.days === d;
          return (
            <Link
              key={d}
              href={link({ days: d === 30 ? "" : d, from: "", to: "" })}
              aria-current={on ? "true" : undefined}
              className={cn(
                "inline-flex h-9 items-center border-border-strong px-3 font-medium not-first:border-l max-md:h-11",
                on ? "bg-accent-subtle text-accent-hover" : "hover:bg-surface",
              )}
            >
              {PERIOD[d]}
            </Link>
          );
        })}
      </nav>
      {only ? null : (
        <details className="group min-w-0 open:w-full">
          <summary className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border-strong px-3.5 font-medium hover:bg-surface max-md:h-11">
            Filter
          </summary>
          <form
            action={path}
            key={callQuery(filter)}
            className="mt-3 grid gap-3 rounded-lg bg-surface px-4 pt-3 pb-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            {Object.entries(keep).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            {filter.from ? null : <input type="hidden" name="days" value={filter.days} />}
            {FIELDS.map((key) => (
              <label key={key} className="block font-medium">
                <span className="mb-1 block">{GROUPS[key].label}</span>
                <Select name={key} defaultValue={filter[key] ?? ""} className="h-10 font-normal">
                  <option value="">Any</option>
                  {GROUPS[key].options.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
            {(["from", "to"] as const).map((key) => (
              <label key={key} className="block font-medium">
                <span className="mb-1 block">{key === "from" ? "From" : "Until"}</span>
                <TextInput
                  type="date"
                  name={key}
                  defaultValue={filter[key]}
                  className="h-10 font-normal"
                />
              </label>
            ))}
            <label className="block font-medium">
              <span className="mb-1 block">Meeting code ends in</span>
              <TextInput
                name="code"
                maxLength={12}
                autoComplete="off"
                defaultValue={filter.code}
                className="h-10 font-normal"
              />
            </label>
            <Button type="submit" variant="secondary" className="min-h-10 self-end sm:col-start-1">
              Show
            </Button>
          </form>
        </details>
      )}
      {filter.from ? (
        <Chip href={link({ from: "", to: "" })}>
          {filter.from === filter.to ? filter.from : `${filter.from} to ${filter.to}`}
        </Chip>
      ) : null}
      {words.map((w) => (
        <Chip key={w.key} href={link({ [w.key]: "" })}>
          {w.label}
        </Chip>
      ))}
    </div>
  );
}

function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      title="Take this filter off"
      className="inline-flex min-h-9 items-center gap-2 rounded-md bg-accent-subtle px-3 font-medium text-accent-hover hover:underline max-md:min-h-11"
    >
      {children}
      <span aria-hidden>&times;</span>
      <span className="sr-only">(take this filter off)</span>
    </Link>
  );
}

/** Since when there is anything to show, while that is less than what was asked for. */
export function Since({ since, from, cut }: { since: Date | null; from: Date; cut?: boolean }) {
  if (cut) {
    return (
      <p className="mb-4 text-sm text-text-2">
        Only the newest 100,000 calls of this time are counted. Choose fewer days for all of them.
      </p>
    );
  }
  if (since && since <= from) return null;
  return (
    <p className="mb-4 text-sm text-text-2">
      {since ? (
        <>
          Connect keeps a history of calls since <When date={since} day />.
        </>
      ) : (
        "No calls yet. Each call is added here when it begins."
      )}
    </p>
  );
}

const TONE: Record<Outcome, Tone> = {
  fine: "ok",
  trouble: "bad",
  alone: "warn",
  short: "off",
  now: "info",
};
export function OutcomeStatus({ outcome }: { outcome: Outcome }) {
  return (
    <Status tone={TONE[outcome]}>
      {GROUPS.outcome.options.find((o) => o.key === outcome)!.label}
    </Status>
  );
}

export const kindLabel = (kind: string) =>
  GROUPS.kind.options.find((o) => o.key === kind)?.label ?? "Meeting";

/** A measure as people read it. Nothing at all where there was nothing to measure. */
export function measureText(key: MeasureKey, value: number | null): string {
  if (value === null) return "";
  switch (MEASURES[key].unit) {
    case "count":
      return count(value);
    case "time":
      return lengthText(value);
    case "average":
      return value.toFixed(1);
    case "share":
      return `${Math.round(value * 100)}%`;
  }
}

/** The difference in the measure's own terms, never in percent: small numbers jump about. */
export function changeText(key: MeasureKey, now: number | null, before: number | null): string {
  if (now === null || before === null) return "";
  const by = Math.abs(now - before);
  const points = Math.abs(Math.round(now * 100) - Math.round(before * 100));
  const text =
    MEASURES[key].unit === "share"
      ? `${points} ${points === 1 ? "point" : "points"}`
      : MEASURES[key].unit === "time" && by >= 36_000
        ? `${Math.round(by / 3600)} h`
        : measureText(key, by);
  if (measureText(key, now) === measureText(key, before)) return "The same";
  return `${text} ${now > before ? "more" : "less"}`;
}

const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** "7 Dec". */
export const dayName = (day: string) => short.format(new Date(`${day}T12:00:00Z`));
