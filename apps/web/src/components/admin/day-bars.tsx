import type { DayCount } from "@/server/ops/watch";
import { count } from "./ui";

const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const name = (day: string) => short.format(new Date(`${day}T00:00:00Z`));

/** The next round number above the highest day, so the line at the top has a name worth reading. */
function top(max: number): number {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((n) => n * step).find((n) => n >= max) ?? max;
}

/**
 * How many a day, one bar for each day. Pointing at a day names it. The same numbers are there as a
 * list for people who hear the page.
 */
export function DayBars({ title, days }: { title: string; days: DayCount[] }) {
  const high = top(Math.max(...days.map((d) => d.count)));
  const total = days.reduce((n, d) => n + d.count, 0);
  const at = [0, Math.floor((days.length - 1) / 2), days.length - 1];
  return (
    <figure className="min-w-0 rounded-lg border border-border-subtle px-4 pt-3 pb-3">
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{title}</span>
        <span className="text-text-2 tabular-nums">
          {count(total)} in {days.length} days
        </span>
      </figcaption>
      <div
        aria-hidden
        className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-xs text-muted"
      >
        <div className="relative h-32 border-t border-b border-border-subtle border-b-border-strong">
          <span className="absolute inset-x-0 top-1/2 border-t border-border-subtle" />
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {days.map((d, i) => (
              <div key={d.day} className="group relative flex h-full flex-1 items-end">
                <span
                  className={`w-full rounded-t-[3px] ${i === days.length - 1 ? "bg-accent/45" : "bg-accent"} group-hover:bg-accent-hover`}
                  style={{ height: `${(d.count / high) * 100}%` }}
                />
                <span
                  className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-text px-2 py-1 whitespace-nowrap text-bg group-hover:block ${i < days.length / 2 ? "left-0" : "right-0"}`}
                >
                  {i === days.length - 1 ? "Today so far" : name(d.day)}: {count(d.count)}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex h-32 flex-col justify-between tabular-nums">
          <span className="-mt-2">{count(high)}</span>
          <span>{count(high / 2)}</span>
          <span className="-mb-1.5">0</span>
        </div>
        <div className="mt-1.5 flex justify-between">
          {at.map((i) => (
            <span key={i}>{i === days.length - 1 ? "Today" : name(days[i]!.day)}</span>
          ))}
        </div>
      </div>
      <ol className="sr-only">
        {days
          .filter((d) => d.count > 0)
          .map((d) => (
            <li key={d.day}>
              {name(d.day)}: {count(d.count)}
            </li>
          ))}
      </ol>
    </figure>
  );
}
