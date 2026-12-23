import { CELL_MIN, CELLS, startOf, type Cell, type Line } from "@/server/ops/watch-rules";
import { Status } from "./ui";
import { When } from "./when";

/** Half an hour for each bar: enough to see when, and wide enough to see at all. */
const PER_BAR = 2;
function bars(cells: Cell[]): Cell[] {
  return Array.from({ length: CELLS / PER_BAR }, (_, i) => {
    const part = cells.slice(i * PER_BAR, (i + 1) * PER_BAR);
    return part.includes("bad") ? "bad" : part.includes("ok") ? "ok" : "unknown";
  });
}

function hours(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.round(minutes / 60);
  return h === 1 ? "1 hour" : `${h} hours`;
}

/** How it is now, and in the title what went wrong before that. */
function State({ line }: { line: Line }) {
  const open = line.bad.find((b) => b.to === null);
  if (open) {
    return (
      <Status tone="bad">
        <span className="font-medium text-danger">
          Not working since <When date={open.from} />
        </span>
      </Status>
    );
  }
  const now = line.cells.at(-1);
  if (now === "bad") return <Status tone="bad">Failing</Status>;
  if (now === "unknown") {
    const never = line.unknownMin >= CELLS * CELL_MIN;
    return <Status tone="off">{never ? "Not checked" : "Unknown now"}</Status>;
  }
  return <Status tone="ok">Working</Status>;
}

/** What the bars say, in words. */
function Past({ line }: { line: Line }) {
  const bad = line.cells.filter((c) => c === "bad").length * CELL_MIN;
  const parts = [
    bad > 0
      ? `${line.name === "pages" ? "Some failed" : line.name === "checks" ? "Failed" : "Down"} for up to ${hours(bad)}`
      : null,
    // The same gap shows in every row, so it is said once: beside the checks themselves.
    line.name === "checks" && line.unknownMin > 0 && line.unknownMin < CELLS * CELL_MIN
      ? `${hours(line.unknownMin)} not checked`
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? <p className="mt-1 text-sm text-text-2">{parts.join(", ")}</p> : null;
}

const BAR: Record<Cell, string> = {
  ok: "h-4 bg-success",
  bad: "h-6 bg-danger",
  unknown: "h-1 bg-border-strong",
};

/**
 * Each thing that has to work: how it is now, and its last 24 hours as bars. A middle bar is checked
 * and fine, a tall red one is trouble, and a dot is time when nobody checked. Colour is never the
 * only sign: the height differs and the words say the same.
 */
export function DayLines({ lines, now }: { lines: Line[]; now: Date }) {
  return (
    <div className="rounded-lg border border-border-subtle">
      <ul>
        {lines.map((l) => (
          <li key={l.name} className="border-border-subtle px-4 pt-3 pb-3.5 not-first:border-t">
            <p className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">{l.label}</span>
              <State line={l} />
            </p>
            <div aria-hidden className="mt-2 flex h-6 items-center gap-[2px]">
              {bars(l.cells).map((c, i) => (
                <span key={i} className={`min-w-0 flex-1 rounded-[1px] ${BAR[c]}`} />
              ))}
            </div>
            <Past line={l} />
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-border-subtle px-4 py-2 text-xs text-muted">
        <When date={startOf(now)} />
        <span>Now</span>
      </p>
    </div>
  );
}
