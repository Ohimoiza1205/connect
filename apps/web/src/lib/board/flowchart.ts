/**
 * A flowchart from plain lines: one step on each line, a question with its answers under it (D-095).
 *
 *   Wake up
 *   Is it raining?
 *     Yes: Take an umbrella
 *     No: Take a hat
 *   Go to school
 *
 * A step that was named before is the same step, so "No: Wake up" goes back. Lines with arrows
 * ("A -> B", or a flowchart copied from somewhere else in the usual notation) are read as well.
 */
export type FlowStep = { text: string; ask: boolean };
export type FlowLink = { from: number; to: number; label: string };
export type Flow = { steps: FlowStep[]; links: FlowLink[] };

export const MAX_STEPS = 60;
const MAX_TEXT = 90;
const ARROW = /\s*(?:-{1,3}>|={2,3}>|-\.+->|→|⇒)\s*/;
const ANSWER = /^([^:?]{1,24}):\s+(\S.*)$/;

const isAsk = (text: string) => /[?？]$/.test(text);
const sameText = (text: string) => text.toLowerCase().replace(/\s+/g, " ").replace(/[.!]$/, "");

function builder() {
  const flow: Flow = { steps: [], links: [] };
  const known = new Map<string, number>();
  return {
    flow,
    /** The step with this name, made when there is none. Null when there are too many. */
    step(name: string, text = name, ask = isAsk(text)): { at: number; fresh: boolean } | null {
      const key = sameText(name);
      const old = known.get(key);
      if (old !== undefined) return { at: old, fresh: false };
      if (flow.steps.length >= MAX_STEPS) return null;
      const at = flow.steps.push({ text: text.slice(0, MAX_TEXT), ask }) - 1;
      known.set(key, at);
      return { at, fresh: true };
    },
    /** What stands in the box of a step that was named earlier only by its letter. */
    rename(at: number, text: string, ask: boolean) {
      flow.steps[at] = { text: text.slice(0, MAX_TEXT), ask };
    },
    link(from: number, to: number, label = "") {
      if (!flow.links.some((l) => l.from === from && l.to === to && l.label === label))
        flow.links.push({ from, to, label: label.slice(0, 30) });
    },
  };
}

type Line = { depth: number; text: string };
type Open = { from: number; label: string };

function fromLines(lines: Line[]): Flow {
  const b = builder();
  let i = 0;

  /** Reads one step and everything that hangs on it. Returns where the way goes on. */
  function read(text: string, depth: number, open: Open[]): Open[] {
    const s = b.step(text);
    if (!s) return open;
    for (const o of open) b.link(o.from, s.at, o.label);
    // Back to an earlier step that already leads somewhere: this way ends there.
    if (!s.fresh && b.flow.links.some((l) => l.from === s.at)) return [];
    if (!isAsk(text)) return [{ from: s.at, label: "" }];
    const answers: Open[] = [];
    let count = 0;
    for (let l = lines[i]; l; l = lines[i]) {
      const answer = l.depth >= depth ? ANSWER.exec(l.text) : null;
      if (!answer) break;
      count++;
      i++;
      const inside = l.depth;
      let ways = read(answer[2]!, inside, [{ from: s.at, label: answer[1]! }]);
      ways = block(inside + 1, ways);
      answers.push(...ways);
    }
    // One answer only: the other one goes straight on.
    if (count === 1) answers.push({ from: s.at, label: "" });
    return count === 0 ? [{ from: s.at, label: "" }] : answers;
  }
  function block(depth: number, open: Open[]): Open[] {
    let ways = open;
    for (let l = lines[i]; l && l.depth >= depth; l = lines[i]) {
      i++;
      ways = read(l.text, l.depth, ways);
    }
    return ways;
  }
  block(0, []);
  return b.flow;
}

/** "a[Start]", "b{Sure?}" or just "Start". */
function part(typed: string): { name: string; text: string | null; ask: boolean } | null {
  const text = typed.replace(/;$/, "").trim();
  if (!text) return null;
  const box = /^([\p{L}\p{N}_-]+)\s*(\{+|\[+|\(+|>)\s*[/"\\]*(.*?)["/\\]*\s*[\])}]+$/u.exec(text);
  if (!box) return { name: text, text: null, ask: isAsk(text) };
  const said = box[3]!.replace(/<br\s*\/?>/gi, " ").trim() || box[1]!;
  return { name: box[1]!, text: said, ask: box[2]!.startsWith("{") || isAsk(said) };
}

function fromArrows(lines: Line[]): Flow {
  const b = builder();
  for (const { text } of lines) {
    if (
      /^(graph|flowchart|subgraph|end|style|classDef|class|click|linkStyle|direction|%%)\b/i.test(
        text,
      )
    )
      continue;
    // "A -- yes --> B" says the same as "A -->|yes| B".
    const row = text.replace(/\s--\s+([^->|]+?)\s+-{2,3}>/g, " -->|$1|");
    let before: number | null = null;
    for (const piece of row.split(ARROW)) {
      const said = /^\|([^|]*)\|\s*(.*)$/.exec(piece) ?? /^([^:[{(]{1,24}):\s+(.*)$/.exec(piece);
      const p = part(said && before !== null ? said[2]! : piece);
      if (!p) continue;
      const s = b.step(p.name, p.text ?? p.name, p.ask);
      if (!s) continue;
      if (!s.fresh && p.text !== null) b.rename(s.at, p.text, p.ask);
      if (before !== null) b.link(before, s.at, said ? said[1]!.replace(/^"|"$/g, "").trim() : "");
      before = s.at;
    }
  }
  return b.flow;
}

export function flowOf(typed: string): Flow | null {
  const lines = typed
    .split("\n")
    .map((l) => l.replace(/\t/g, "  "))
    .filter((l) => l.trim())
    .slice(0, 200)
    .map((l) => ({
      depth: l.length - l.trimStart().length,
      text: l
        .trim()
        .replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, "")
        .trim(),
    }))
    .filter((l) => l.text);
  if (lines.length === 0) return null;
  const least = Math.min(...lines.map((l) => l.depth));
  const flow = lines.some((l) => ARROW.test(l.text))
    ? fromArrows(lines)
    : fromLines(lines.map((l) => ({ ...l, depth: l.depth - least })));
  return flow.steps.length > 0 ? flow : null;
}

export type PlacedStep = FlowStep & { x: number; y: number; width: number; height: number };
export type PlacedLink = FlowLink & {
  points: [number, number][];
  /** Where the answer stands. */
  at: [number, number];
};

const LETTER = 9.6;
const DOWN = 64;
const APART = 44;

function sizeOf(s: FlowStep) {
  const long = Math.max(...s.text.split(/\s+/).map((w) => w.length)) * LETTER;
  const all = s.text.length * LETTER;
  if (s.ask) {
    // Words fit in the middle half of a diamond.
    const inner = Math.max(long, Math.min(all, Math.max(110, Math.sqrt(all * 60))));
    const rows = Math.ceil((all * 1.15) / inner);
    return { width: Math.round(inner * 2 + 36), height: Math.round(rows * 48 + 44) };
  }
  const inner = Math.max(long, Math.min(all, 190));
  const rows = Math.ceil((all * (all > inner ? 1.1 : 1)) / inner);
  return { width: Math.max(130, Math.round(inner + 36)), height: rows * 24 + 32 };
}

/** From the top down: each step under the ones that lead to it, and ways back along the side. */
export function placeFlow(flow: Flow): { steps: PlacedStep[]; links: PlacedLink[] } {
  const n = flow.steps.length;
  const out: number[][] = Array.from({ length: n }, () => []);
  flow.links.forEach((l, i) => out[l.from]!.push(i));

  // A link that leads to a step still being walked goes back.
  const back = new Set<number>();
  const state = new Array<0 | 1 | 2>(n).fill(0);
  const order: number[] = [];
  const walk = (s: number) => {
    state[s] = 1;
    for (const i of out[s]!) {
      const to = flow.links[i]!.to;
      if (state[to] === 1) back.add(i);
      else if (state[to] === 0) walk(to);
    }
    state[s] = 2;
    order.push(s);
  };
  for (let s = 0; s < n; s++) if (state[s] === 0) walk(s);
  const row = new Array<number>(n).fill(0);
  for (const s of order.toReversed())
    for (const i of out[s]!)
      if (!back.has(i)) {
        const to = flow.links[i]!.to;
        row[to] = Math.max(row[to]!, row[s]! + 1);
      }

  // A link over several rows keeps a place free in each, so that it crosses no box.
  type Cell = { width: number; x: number; up: Cell[]; down: Cell[]; step: number | null };
  const cells: Cell[] = flow.steps.map((s, step) => ({
    width: sizeOf(s).width,
    x: 0,
    up: [],
    down: [],
    step,
  }));
  const rows: Cell[][] = Array.from({ length: Math.max(...row) + 1 }, () => []);
  cells.forEach((c, i) => rows[row[i]!]!.push(c));
  const through = new Map<number, Cell[]>();
  flow.links.forEach((l, i) => {
    if (back.has(i)) return;
    let above = cells[l.from]!;
    const way: Cell[] = [];
    for (let r = row[l.from]! + 1; r < row[l.to]!; r++) {
      const c: Cell = { width: 24, x: 0, up: [above], down: [], step: null };
      above.down.push(c);
      rows[r]!.push(c);
      way.push(c);
      above = c;
    }
    above.down.push(cells[l.to]!);
    cells[l.to]!.up.push(above);
    through.set(i, way);
  });

  const middle = (all: Cell[]) => all.reduce((sum, c) => sum + c.x, 0) / all.length;
  /** As near as can be to where each wants to be, in this order, without touching. */
  const settle = (r: Cell[], want: number[]) => {
    const gap = (i: number) => (r[i - 1]!.width + r[i]!.width) / 2 + APART;
    r.forEach((c, i) => (c.x = i === 0 ? want[i]! : Math.max(want[i]!, r[i - 1]!.x + gap(i))));
    const off = r.reduce((sum, c, i) => sum + want[i]! - c.x, 0) / r.length;
    r.forEach((c) => (c.x += off));
  };
  rows.forEach((r, i) => {
    if (i > 0) {
      const place = new Map(rows[i - 1]!.map((c, k) => [c, k]));
      const wish = (c: Cell) =>
        c.up.reduce((sum, u) => {
          const own = place.get(u) ?? 0;
          // Answers stand in the order in which they were written.
          return sum + own + (u.down.indexOf(c) + 1) / (u.down.length + 1);
        }, 0) / Math.max(1, c.up.length);
      const wishes = new Map(r.map((c) => [c, wish(c)]));
      r.sort((a, b) => wishes.get(a)! - wishes.get(b)!);
    }
    settle(
      r,
      r.map((c) => (c.up.length ? middle(c.up) : 0)),
    );
  });
  for (let turn = 0; turn < 6; turn++) {
    for (const r of rows.toReversed())
      settle(
        r,
        r.map((c) => (c.down.length ? middle(c.down) : c.x)),
      );
    for (const r of rows)
      settle(
        r,
        r.map((c) => (c.up.length ? middle(c.up) : c.x)),
      );
  }
  // A question stands above the middle of its answers.
  for (const r of rows.toReversed())
    if (r.length === 1 && r[0]!.down.length > 1) r[0]!.x = middle(r[0]!.down);

  const high = rows.map((r) =>
    Math.max(24, ...r.map((c) => (c.step === null ? 0 : sizeOf(flow.steps[c.step]!).height))),
  );
  const top: number[] = [];
  high.reduce((y, h, i) => {
    top[i] = y;
    return y + h + DOWN;
  }, 0);
  const steps = flow.steps.map((s, i): PlacedStep => {
    const size = sizeOf(s);
    return {
      ...s,
      ...size,
      x: Math.round(cells[i]!.x - size.width / 2),
      y: Math.round(top[row[i]!]! + (high[row[i]!]! - size.height) / 2),
    };
  });

  const right = Math.max(...steps.map((s) => s.x + s.width));
  let lane = 0;
  const links = flow.links.map((l, i): PlacedLink => {
    const [a, z] = [steps[l.from]!, steps[l.to]!];
    if (back.has(i)) {
      const x = right + 40 + 26 * lane++;
      const y0 = a.y + a.height / 2;
      const y1 = z.y + z.height / 2 + (l.from === l.to ? -a.height / 4 : 0);
      return {
        ...l,
        points: [
          [a.x + a.width, y0],
          [x, y0],
          [x, y1],
          [z.x + z.width, y1],
        ],
        at: [a.x + a.width + 26, y0 - 14],
      };
    }
    const start: [number, number] = [a.x + a.width / 2, a.y + a.height];
    const end: [number, number] = [z.x + z.width / 2, z.y];
    const points: [number, number][] = [start];
    // Down, across, down: straight lines are easier to follow than slanted ones.
    const turnTo = (x: number, from: number, to: number) => {
      const last = points.at(-1)!;
      if (Math.abs(last[0] - x) < 2) return;
      const y = Math.round((from + to) / 2);
      points.push([last[0], y], [x, y]);
    };
    let r = row[l.from]!;
    for (const c of through.get(i) ?? []) {
      turnTo(Math.round(c.x), top[r]! + high[r]!, top[r + 1]!);
      r++;
    }
    turnTo(end[0], top[r]! + high[r]!, top[r + 1]!);
    points.push(end);
    // Beside the line, near the question: over the way across when there is one.
    const across = points[2];
    const at: [number, number] = across
      ? [(points[1]![0] + across[0]) / 2, across[1] - 14]
      : [start[0] + 24, start[1] + 22];
    return { ...l, points, at };
  });
  return { steps, links };
}
