/**
 * The last 24 hours as lines, one for each thing that has to work (D-050). Pure, so what the
 * picture claims can be tested. The rule that matters most: when nothing was checked, the line says
 * so. It never shows "fine" for time nobody was looking.
 */
export const HOURS = 24;
export const CELL_MIN = 15;
const CELL_MS = CELL_MIN * 60_000;
export const CELLS = (HOURS * 60) / CELL_MIN;

/** ok: checked and fine. bad: something was wrong. unknown: nothing was checked. */
export type Cell = "ok" | "bad" | "unknown";
export type Line = { name: string; label: string; cells: Cell[]; bad: Span[]; unknownMin: number };
export type Span = { from: Date; to: Date | null };

export type WatchInput = {
  now: Date;
  /** When the five-minute check ran, and whether it worked. */
  ticks: { at: Date; ok: boolean }[];
  /** Alerts that were open at some time in the window. */
  alerts: { key: string; from: Date; to: Date | null }[];
  /** Hours with unexpected errors. */
  errors: { hour: Date; count: number }[];
  /** Services not set up here are left out. */
  configured: { media: boolean; collab: boolean };
};

export const startOf = (now: Date) =>
  new Date(Math.floor(now.getTime() / CELL_MS) * CELL_MS - (CELLS - 1) * CELL_MS);

export function watchLines(input: WatchInput): Line[] {
  const start = startOf(input.now).getTime();
  const index = (d: Date) => Math.floor((d.getTime() - start) / CELL_MS);
  const looked = new Array<boolean>(CELLS).fill(false);
  const failed = new Array<boolean>(CELLS).fill(false);
  for (const t of input.ticks) {
    const i = index(t.at);
    if (i < 0 || i >= CELLS) continue;
    // A check that failed did not see anything.
    if (t.ok) looked[i] = true;
    else failed[i] = true;
  }
  // The newest cell has only just begun: it is as good as the one before while checks are on time.
  const newest = Math.max(0, ...input.ticks.filter((t) => t.ok).map((t) => t.at.getTime()));
  if (looked[CELLS - 2] && input.now.getTime() - newest < 12 * 60_000) looked[CELLS - 1] = true;

  const line = (name: string, label: string, bad: Span[], badCells?: boolean[]): Line => {
    const cells: Cell[] = looked.map((l) => (l ? "ok" : "unknown"));
    for (const s of bad) {
      const last = s.to ? index(s.to) : CELLS - 1;
      for (let i = Math.max(0, index(s.from)); i <= Math.min(CELLS - 1, last); i++)
        cells[i] = "bad";
    }
    badCells?.forEach((b, i) => {
      if (b) cells[i] = "bad";
    });
    return {
      name,
      label,
      cells,
      bad,
      unknownMin: cells.filter((c) => c === "unknown").length * CELL_MIN,
    };
  };
  const spans = (key: string): Span[] =>
    input.alerts
      .filter((a) => a.key === key)
      .map((a) => ({ from: new Date(Math.max(a.from.getTime(), start)), to: a.to }));

  const errorSpans = input.errors
    .filter((e) => e.count > 0 && e.hour.getTime() + 3_600_000 > start)
    .map((e) => ({
      from: new Date(Math.max(e.hour.getTime(), start)),
      to: new Date(Math.min(e.hour.getTime() + 3_600_000 - 1, input.now.getTime())),
    }));

  return [
    ...(input.configured.media ? [line("media", "Video calls", spans("service_down:media"))] : []),
    ...(input.configured.collab
      ? [line("collab", "Whiteboards", spans("service_down:collab"))]
      : []),
    line("email", "Email", spans("email_failing")),
    line("pages", "Pages", errorSpans),
    line("checks", "Checks", [], failed),
  ];
}
