import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { count } from "../ui";

/**
 * Charts about calls, in the hand of DayBars: one blue, thin marks, hairlines, the exact number on
 * pointing, and the same numbers as a list for people who hear the page.
 */

/** The next round number above the highest value, so the line at the top has a name worth reading. */
export function roundUp(max: number): number {
  if (max <= 2) return 2;
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((n) => n * step).find((n) => n >= max) ?? max;
}

const TIP =
  "pointer-events-none absolute z-10 hidden rounded-md bg-text px-2 py-1 text-xs whitespace-nowrap text-bg group-hover:block";

export function Frame({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cn("min-w-0 rounded-lg border border-border-subtle px-4 pt-3 pb-3", className)}
    >
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium">{title}</span>
        {aside ? <span className="text-text-2 tabular-nums">{aside}</span> : null}
      </figcaption>
      {children}
    </figure>
  );
}

export type Column = { key: string; label: string; value: number; text: string; faint?: boolean };

/** One bar for each step in time. */
export function Columns({
  title,
  aside,
  columns,
  axis = (n) => count(n),
  unit = 1,
}: {
  title: string;
  aside?: ReactNode;
  columns: Column[];
  axis?: (n: number) => string;
  /** What one step of the axis is worth: 3600 for seconds read as hours. */
  unit?: number;
}) {
  const high = roundUp(Math.max(0, ...columns.map((c) => c.value)) / unit) * unit;
  const n = columns.length;
  const at = n < 3 ? columns.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];
  return (
    <Frame title={title} aside={aside}>
      <div
        aria-hidden
        className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-xs text-muted"
      >
        <div className="relative h-32 border-t border-b border-border-subtle border-b-border-strong">
          <span className="absolute inset-x-0 top-1/2 border-t border-border-subtle" />
          <div
            className={cn(
              "absolute inset-0 flex items-end",
              n > 200 ? "" : n > 60 ? "gap-px" : "gap-[2px]",
            )}
          >
            {columns.map((c, i) => (
              <div
                key={c.key}
                className="group relative flex h-full flex-1 items-end justify-center"
              >
                <span
                  className={cn(
                    "w-full max-w-6 group-hover:bg-accent-hover",
                    n > 60 ? "rounded-t-[1px]" : "rounded-t-[3px]",
                    c.faint ? "bg-accent/45" : "bg-accent",
                  )}
                  style={{ height: `${(c.value / high) * 100}%` }}
                />
                <span className={cn(TIP, "bottom-full mb-1", i < n / 2 ? "left-0" : "right-0")}>
                  <strong className="font-semibold">{c.text}</strong> {c.label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex h-32 flex-col justify-between tabular-nums">
          <span className="-mt-2">{axis(high / unit)}</span>
          <span>{axis(high / 2 / unit)}</span>
          <span className="-mb-1.5">0</span>
        </div>
        <div className="mt-1.5 flex justify-between">
          {at.map((i) => (
            <span key={i}>{columns[i]!.label}</span>
          ))}
        </div>
      </div>
      <List items={columns.filter((c) => c.value > 0)} />
    </Frame>
  );
}

function List({ items }: { items: { key: string; label: string; text: string }[] }) {
  return (
    <ol className="sr-only">
      {items.map((c) => (
        <li key={c.key}>
          {c.label}: {c.text}
        </li>
      ))}
    </ol>
  );
}

/** The shape of a row's days, small enough for a table. The numbers are in the row itself. */
export function Spark({ values }: { values: (number | null)[] }) {
  const high = Math.max(...values.map((v) => v ?? 0), 0);
  if (high === 0) return null;
  return (
    <span aria-hidden className="flex h-7 w-32 items-end gap-px">
      {values.map((v, i) => (
        <span
          key={i}
          className={cn(
            "min-w-0 flex-1 rounded-t-[1px]",
            v ? "bg-accent/70" : "bg-border-strong/50",
          )}
          style={{ height: v ? `${Math.max(6, (v / high) * 100)}%` : "1px" }}
        />
      ))}
    </span>
  );
}

export type Bar = { key: string; label: string; value: number; text: string; href?: string };

/** Named groups, one bar each. A group leads to its calls. */
export function RowBars({
  title,
  aside,
  bars,
  empty,
}: {
  title: string;
  aside?: ReactNode;
  bars: Bar[];
  empty?: string;
}) {
  const high = Math.max(...bars.map((b) => b.value), 0);
  return (
    <Frame title={title} aside={aside}>
      {high === 0 && empty ? (
        <p className="mt-3 text-sm text-text-2">{empty}</p>
      ) : (
        <ul className="mt-2 text-sm">
          {bars.map((b) => {
            const row = (
              <>
                <span className="truncate">{b.label}</span>
                <span className="flex h-3 items-center" aria-hidden>
                  <span
                    className="h-full rounded-r-[3px] bg-accent"
                    style={{ width: high ? `${(b.value / high) * 100}%` : 0 }}
                  />
                </span>
                <span className="text-right text-text-2 tabular-nums">{b.text}</span>
              </>
            );
            const look =
              "-mx-2 grid min-h-8 grid-cols-[8.5rem_minmax(0,1fr)_minmax(3rem,auto)] items-center gap-x-3 rounded-md px-2";
            return (
              <li key={b.key}>
                {b.href && b.value > 0 ? (
                  <Link href={b.href} className={cn(look, "hover:bg-surface")}>
                    {row}
                  </Link>
                ) : (
                  <div className={look}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Frame>
  );
}

/** From empty to full in five steps of one blue. */
export const HEAT = [
  "bg-surface",
  "bg-accent/20",
  "bg-accent/40",
  "bg-accent/65",
  "bg-accent",
] as const;
export const heatOf = (value: number, high: number) =>
  value <= 0 || high <= 0 ? 0 : Math.min(4, Math.ceil((value / high) * 4));

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hour = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;

/** The week as a map: when calls begin. */
export function WeekMap({ grid }: { grid: number[][] }) {
  const high = Math.max(...grid.flat());
  return (
    <Frame title="When calls begin" aside={`Up to ${count(high)} in an hour`}>
      <div
        aria-hidden
        className="mt-3 grid grid-cols-[2rem_minmax(0,1fr)] gap-x-1 text-xs text-muted"
      >
        {grid.map((hours, d) => (
          <div key={d} className="contents">
            <span className="leading-5">{DAYS[d]}</span>
            <div className="mb-[2px] flex h-5 gap-[2px]">
              {hours.map((n, h) => (
                <span
                  key={h}
                  className={cn(
                    "group relative min-w-0 flex-1 rounded-[2px] hover:outline-2 hover:outline-text",
                    HEAT[heatOf(n, high)],
                  )}
                >
                  <span className={cn(TIP, "bottom-full mb-1", h < 12 ? "left-0" : "right-0")}>
                    <strong className="font-semibold">{count(n)}</strong> {DAYS[d]} {hour(h)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}
        <span />
        <div className="mt-1 flex">
          {[0, 6, 12, 18].map((h) => (
            <span key={h} className="flex-1">
              {hour(h)}
            </span>
          ))}
        </div>
      </div>
      <List
        items={grid.flatMap((hours, d) =>
          hours.flatMap((n, h) =>
            n > 0 ? [{ key: `${d}-${h}`, label: `${DAYS[d]} ${hour(h)}`, text: count(n) }] : [],
          ),
        )}
      />
    </Frame>
  );
}

/** A share through time, from 0 to 100%. */
export function ShareLine({
  title,
  aside,
  points,
  ends,
  label,
}: {
  title: string;
  aside?: ReactNode;
  points: number[];
  /** What the left and the right end are called. */
  ends: [string, string];
  /** What a point is called, for pointing at it. */
  label: (i: number) => string;
}) {
  const n = points.length - 1;
  const xy = points.map((p, i) => `${(i / n) * 100},${(1 - p) * 100}`);
  return (
    <Frame title={title} aside={aside}>
      <div
        aria-hidden
        className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-xs text-muted"
      >
        <div className="relative h-32 border-t border-b border-border-subtle border-b-border-strong">
          <span className="absolute inset-x-0 top-1/2 border-t border-border-subtle" />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
          >
            <polygon points={`0,100 ${xy.join(" ")} 100,100`} className="fill-accent/10" />
            <polyline
              points={xy.join(" ")}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-accent"
            />
          </svg>
          <div className="absolute inset-0 flex">
            {points.map((p, i) => (
              <span key={i} className="group relative flex-1">
                <span className="absolute inset-y-0 left-1/2 hidden border-l border-border-strong group-hover:block" />
                <span className={cn(TIP, "bottom-full mb-1", i < n / 2 ? "left-0" : "right-0")}>
                  <strong className="font-semibold">{Math.round(p * 100)}%</strong> {label(i)}
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className="flex h-32 flex-col justify-between tabular-nums">
          <span className="-mt-2">100%</span>
          <span>50%</span>
          <span className="-mb-1.5">0</span>
        </div>
        <div className="mt-1.5 flex justify-between">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      </div>
      <List
        items={points.map((p, i) => ({
          key: String(i),
          label: label(i),
          text: `${Math.round(p * 100)}%`,
        }))}
      />
    </Frame>
  );
}

/** How much of something is used, and where it stood before if that is known. */
export function Meter({ part, tone }: { part: number; tone: "accent" | "warning" | "danger" }) {
  const fill = { accent: "bg-accent", warning: "bg-warning", danger: "bg-danger" }[tone];
  const track = {
    accent: "bg-accent-subtle",
    warning: "bg-warning-subtle",
    danger: "bg-danger-subtle",
  }[tone];
  return (
    <span aria-hidden className={cn("block h-2 w-full overflow-hidden rounded-full", track)}>
      <span
        className={cn("block h-full rounded-full", fill)}
        style={{ width: `${Math.min(100, part * 100)}%` }}
      />
    </span>
  );
}
