/**
 * What the whiteboard looked like at any moment of a lesson (D-096). The sync server wrote down
 * every change (apps/collab/src/replay.ts says how). This plays them forwards from the nearest
 * kept moment, so going back an hour is as quick as going back a second.
 */

export type ReplayElement = Record<string, unknown> & {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
export type ReplayFile = { id: string; mimeType: string; dataURL: string };
type Shown = { pos: string; el: ReplayElement; rev: number };
export type Box = [x: number, y: number, width: number, height: number];
type Event = [t: number, what: string, ...rest: unknown[]];
type State = { at: number; index: number; shown: Map<string, Shown>; paper: string };

/** A copy of the board is kept each time this many changes went by. */
const KEEP_EVERY = 1500;
/** Changes are written down ten times a second: a growing line is drawn on in between. */
const STEP_MS = 100;

const record = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const list = (v: unknown) => (Array.isArray(v) ? (v as unknown[]) : []);

function apply(state: State, e: Event, index: number, share = 1) {
  const { shown } = state;
  switch (e[1]) {
    case "x":
      shown.clear();
      break;
    case "s": {
      const el = record(e[3]) as ReplayElement;
      if (typeof el.id === "string") shown.set(el.id, { pos: String(e[2]), el, rev: index });
      break;
    }
    case "p": {
      const old = shown.get(String(e[2]));
      if (!old) break;
      const pos = typeof e[4] === "string" ? e[4] : old.pos;
      shown.set(old.el.id, { pos, el: { ...old.el, ...record(e[3]) }, rev: index });
      break;
    }
    case "+": {
      const old = shown.get(String(e[2]));
      if (!old) break;
      const count = Math.ceil(list(e[3]).length * share);
      const points = [...list(old.el.points), ...list(e[3]).slice(0, count)];
      const pressures = [...list(old.el.pressures), ...list(e[4]).slice(0, count)];
      const el = { ...old.el, ...record(e[5]), points, pressures };
      shown.set(old.el.id, { pos: old.pos, el, rev: share === 1 ? index : -index - share });
      break;
    }
    case "d":
      for (const id of list(e[2])) shown.delete(String(id));
      break;
    case "l":
      state.paper = String(e[2]);
      break;
  }
}

const copy = (s: State): State => ({ ...s, shown: new Map(s.shown) });

export class Timeline {
  readonly files: ReplayFile[] = [];
  /** When each thing was first drawn. Not in here: what was there from the beginning. */
  readonly drawnAt = new Map<string, number>();
  /** Drawn while nothing was kept: in a pause, or before the sync server was back. */
  readonly meanwhile = new Set<string>();
  /** The words on the board, as they were last, also those that were erased later. */
  readonly texts = new Map<string, string>();
  readonly views: { t: number; box: Box }[] = [];
  private readonly events: Event[] = [];
  private readonly kept: State[] = [];
  private readonly pointers: { t: number; at: [number, number, boolean] | null }[] = [];
  private now: State = { at: 0, index: 0, shown: new Map(), paper: "plain" };
  private last: State;

  constructor(lines: readonly unknown[]) {
    const known = new Set<string>();
    let began = false;
    let restart = -1;
    for (const line of lines) {
      if (!Array.isArray(line) || typeof line[0] !== "number" || typeof line[1] !== "string")
        continue;
      const e = line as Event;
      const [t, what] = e;
      const n = e.slice(2);
      if (what === "a") {
        const f = record(e[2]);
        if (typeof f.id === "string" && typeof f.dataURL === "string")
          this.files.push({
            id: f.id,
            mimeType: String(f.mimeType ?? "image/png"),
            dataURL: f.dataURL,
          });
      } else if (what === "v") {
        if (n.length === 4 && n.every((x) => typeof x === "number") && (n[2] as number) > 0)
          this.views.push({ t, box: n as Box });
      } else if (what === "c") {
        const at = typeof n[0] === "number" && typeof n[1] === "number";
        this.pointers.push({ t, at: at ? [n[0] as number, n[1] as number, n[2] === 1] : null });
      } else {
        if (what === "x") restart = t;
        if (what === "s") {
          const id = String(record(e[3]).id);
          // The first picture of the board is written down in the moment it is opened.
          if (!known.has(id) && (began || t > restart + STEP_MS)) this.drawnAt.set(id, t);
          if (!known.has(id) && began && t <= restart + STEP_MS) this.meanwhile.add(id);
          known.add(id);
        }
        const [id, now] = what === "s" ? [record(e[3]).id, e[3]] : [e[2], e[3]];
        const text = what === "s" || what === "p" ? record(now).text : undefined;
        if (typeof text === "string" && text.trim()) this.texts.set(String(id), text);
        if (t > restart + STEP_MS) began = true;
        this.events.push(e);
      }
    }
    const state = copy(this.now);
    this.kept.push(copy(state));
    this.events.forEach((e, i) => {
      apply(state, e, i + 1);
      state.at = e[0];
      state.index = i + 1;
      if (state.index % KEEP_EVERY === 0) this.kept.push(copy(state));
    });
    this.last = state;
  }

  /** Goes to this moment. Cheap for the next one, and for any other. */
  private go(t: number) {
    if (t < this.now.at || this.now.index === 0) {
      let k = this.kept.length - 1;
      while (k > 0 && this.kept[k]!.at > t) k--;
      this.now = copy(this.kept[k]!);
    } else {
      const ahead = this.kept.findLast((s) => s.at <= t);
      if (ahead && ahead.index > this.now.index + KEEP_EVERY) this.now = copy(ahead);
    }
    while (this.now.index < this.events.length && this.events[this.now.index]![0] <= t) {
      const e = this.events[this.now.index]!;
      apply(this.now, e, ++this.now.index);
    }
    this.now.at = t;
  }

  /**
   * Everything on the board at this moment, from back to front, and a key that says if it changed.
   * Null when nothing did since `known`, which is so for most pictures of a film.
   */
  at(t: number): { elements: ReplayElement[]; key: string; paper: string };
  at(t: number, known: string): { elements: ReplayElement[]; key: string; paper: string } | null;
  at(t: number, known?: string) {
    this.go(t);
    let state = this.now;
    let key = String(state.index);
    const next = this.events[state.index];
    if (next?.[1] === "+" && next[0] - t < STEP_MS) {
      const share = Math.round((1 - (next[0] - t) / STEP_MS) * 8) / 8;
      if (share > 0) {
        key += `+${share}`;
        if (key === known) return null;
        state = copy(state);
        apply(state, next, state.index + 1, share);
      }
    }
    if (key === known) return null;
    return { elements: ordered(state.shown), key, paper: state.paper };
  }

  /** The board as it was left. */
  end(): ReplayElement[] {
    return ordered(this.last.shown);
  }

  view(t: number): Box | null {
    return (before(this.views, t) ?? this.views[0])?.box ?? null;
  }
  pointer(t: number): [number, number, boolean] | null {
    return before(this.pointers, t)?.at ?? null;
  }

  /** How much was drawn in each of so many equal parts of the lesson, from 0 to 1. */
  activity(parts: number, durationMs: number): number[] {
    const out = new Array<number>(parts).fill(0);
    for (const e of this.events) {
      const id = e[1] === "s" ? String(record(e[3]).id) : "";
      if (e[1] === "x" || e[1] === "l" || (id && !this.drawnAt.has(id))) continue;
      out[Math.min(parts - 1, Math.floor((e[0] / Math.max(1, durationMs)) * parts))]!++;
    }
    const most = Math.max(1, ...out);
    return out.map((n) => Math.sqrt(n / most));
  }
}

function before<T extends { t: number }>(all: readonly T[], t: number): T | undefined {
  let low = 0;
  let high = all.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (all[mid]!.t <= t) low = mid + 1;
    else high = mid;
  }
  return all[low - 1];
}

function ordered(shown: Map<string, Shown>): ReplayElement[] {
  return [...shown.values()]
    .sort((a, b) => (a.pos > b.pos ? 1 : a.pos < b.pos ? -1 : 0))
    .map((s) => element(s));
}

const made = new WeakMap<ReplayElement, ReplayElement>();
/** What the drawing library expects besides. The same object as long as nothing changed on it. */
function element(s: Shown): ReplayElement {
  let el = made.get(s.el);
  if (!el) {
    const rev = Math.abs(Math.round(s.rev)) + 1;
    el = { ...s.el, version: rev, versionNonce: rev, updated: 1, isDeleted: false, index: null };
    made.set(s.el, el);
  }
  return el;
}

/** Stretches of at least `least` seconds in which nobody spoke and nothing was drawn. */
export function pauses(
  loud: readonly string[],
  activity: readonly number[],
  durationMs: number,
  least = 4,
): { from: number; to: number }[] {
  const seconds = Math.floor(durationMs / 1000);
  const out: { from: number; to: number }[] = [];
  let from = -1;
  for (let s = 0; s <= seconds; s++) {
    const busy = s === seconds || loud.some((l) => (l[s] ?? "0") > "0") || (activity[s] ?? 0) > 0;
    if (!busy) {
      if (from < 0) from = s;
    } else if (from >= 0) {
      // A breath stays before and after, so that nobody is cut off.
      if (s - from >= least) out.push({ from: from * 1000 + 700, to: s * 1000 - 700 });
      from = -1;
    }
  }
  return out;
}
