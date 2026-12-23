import { CELL_MIN, CELLS, startOf, type Line } from "@/server/ops/watch-rules";
import { When } from "./ui";

/** Runs of the same state, so a quiet day is one long bar and not 96 boxes. */
function runs(cells: Line["cells"]) {
  const out: { state: Line["cells"][number]; at: number; length: number }[] = [];
  cells.forEach((state, i) => {
    const last = out.at(-1);
    if (last?.state === state) last.length++;
    else out.push({ state, at: i, length: 1 });
  });
  return out;
}

function hours(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.round(minutes / 60);
  return h === 1 ? "1 hour" : `${h} hours`;
}

function Note({ line }: { line: Line }) {
  const bad = line.cells.filter((c) => c === "bad").length * CELL_MIN;
  const open = line.bad.find((b) => b.to === null);
  if (open) {
    return (
      <span className="font-medium text-danger">
        Not working since <When date={open.from} />
      </span>
    );
  }
  if (bad > 0) {
    const what = line.name === "pages" ? "Some failed" : line.name === "checks" ? "Failed" : "Down";
    return (
      <span className="text-danger">
        {what} for up to {hours(bad)}
      </span>
    );
  }
  if (line.unknownMin >= CELLS * CELL_MIN) return <>Not checked</>;
  if (line.cells.at(-1) === "unknown") return <>Unknown now</>;
  if (line.unknownMin > 0) return <>No problems seen, {hours(line.unknownMin)} unchecked</>;
  return <>No problems</>;
}

/**
 * The last 24 hours, one line for each thing that has to work. A solid line is checked and fine, a
 * thick red one is trouble, and dots are time when nobody checked. Colour is never the only sign:
 * the shape differs and the words beside each line say the same.
 */
export function DayLines({ lines, now }: { lines: Line[]; now: Date }) {
  const start = startOf(now);
  // The same few words beside every line would hide the one that differs, so say them once.
  const unknown = Math.max(0, ...lines.map((l) => l.unknownMin));
  const calm = lines.every(
    (l) => !l.cells.includes("bad") && l.cells.at(-1) === "ok" && l.unknownMin === unknown,
  );
  return (
    <div>
      {calm ? (
        <p className="mb-3 text-text-2">
          {unknown === 0
            ? "Everything worked."
            : `Everything worked when it was checked. For ${hours(unknown)} nobody checked: the dots.`}
        </p>
      ) : null}
      <ul className="space-y-1">
        {lines.map((l) => (
          <li
            key={l.name}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 text-sm sm:grid-cols-[6.5rem_minmax(0,1fr)_16rem]"
          >
            <span className="font-medium">{l.label}</span>
            <span className="text-text-2 max-sm:text-right sm:order-3">
              {calm ? null : <Note line={l} />}
            </span>
            <svg
              viewBox={`0 0 ${CELLS} 10`}
              preserveAspectRatio="none"
              aria-hidden
              className="h-6 w-full max-sm:col-span-2 max-sm:h-5 sm:order-2"
            >
              {runs(l.cells).map((r) => (
                <line
                  key={r.at}
                  x1={r.at}
                  x2={r.at + r.length}
                  y1={5}
                  y2={5}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={r.state === "bad" ? 14 : r.state === "ok" ? 3 : 2}
                  strokeDasharray={r.state === "unknown" ? "2 5" : undefined}
                  className={
                    r.state === "bad"
                      ? "stroke-danger"
                      : r.state === "ok"
                        ? "stroke-success"
                        : "stroke-border-strong"
                  }
                />
              ))}
            </svg>
          </li>
        ))}
      </ul>
      <p className="mt-1 grid text-xs text-muted sm:grid-cols-[6.5rem_minmax(0,1fr)_16rem] sm:gap-x-4">
        <span className="hidden sm:block" />
        <span className="flex justify-between">
          <span>
            <When date={start} />
          </span>
          <span>Now</span>
        </span>
      </p>
    </div>
  );
}
