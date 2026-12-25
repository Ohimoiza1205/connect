import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { Document } from "@hocuspocus/server";
import * as Y from "yjs";

/**
 * Lesson replay (D-098): while a lesson is being kept, everything that happens on its whiteboard is
 * written down with the moment it happened. One change is one JSON array, `[ms, what, ...]`, one on
 * a line:
 *   x                      what follows starts from an empty board (the first lines, or after a restart)
 *   s pos element          a whole element
 *   p id changes [pos]     what changed on it (null: taken away)
 *   + id points pressures changes   a stroke that grew
 *   d ids                  taken off the board
 *   a file                 a picture that is on the board
 *   l paper                what is under the drawing
 *   v box                  what the teacher sees: x, y, width, height
 *   c x y laser            where the teacher points, or nothing
 * Read again in apps/web/src/lib/replay/timeline.ts.
 */
export type ReplayEvent = [number, string, ...unknown[]];

export interface LiveReplay {
  id: string;
  /** The person who keeps the lesson: only their view and pointer are written down. */
  author: string;
  /** How long ago it started. */
  sinceMs: number;
  /** What was already written, after a restart of this server. */
  bytes: number;
}
export interface ReplayStore {
  live(boardId: string): Promise<LiveReplay | null>;
  /** False when the lesson is not being kept any more. */
  add(replayId: string, run: number, seq: number, data: Uint8Array): Promise<boolean>;
}

/** The biggest history of one lesson, packed. Three hours of steady drawing is about 6 MB. */
export const MAX_REPLAY_BOARD_BYTES = 40 * 1024 * 1024;
const TICK_MS = 100;
const FLUSH_MS = 3000;
const LOOK_MS = 200;

type El = Record<string, unknown> & { id: string };
type Known = { pos: string; version: unknown; nonce: unknown; el: El };
type Look = { client: number; view: number[] | null; pointer: number[] | null };

/** Bookkeeping of the editor that a replay does not need. */
const SKIP = new Set(["version", "versionNonce", "updated", "index", "isDeleted"]);
const pack = promisify(gzip);
const round = (n: number) => Math.round(n * 100) / 100;
const roundPoints = (points: unknown[]) =>
  points.map((p) => (Array.isArray(p) ? p.map((n) => (typeof n === "number" ? round(n) : n)) : p));

function clean(el: El): El {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(el)) {
    if (SKIP.has(k)) continue;
    out[k] =
      k === "points" && Array.isArray(v) ? roundPoints(v) : typeof v === "number" ? round(v) : v;
  }
  return out as El;
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function grew(before: unknown, after: unknown): after is unknown[] {
  return (
    Array.isArray(before) &&
    Array.isArray(after) &&
    before.length > 0 &&
    after.length > before.length &&
    before.every((p, i) => same(p, after[i]))
  );
}

/** The shortest way to say how an element changed. */
export function changeOf(
  t: number,
  before: { pos: string; el: El },
  after: { pos: string; el: El },
): ReplayEvent | null {
  const a = before.el;
  const b = after.el;
  const changed: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    if (!same(a[k], b[k])) changed[k] = b[k] ?? null;
  const moved = before.pos !== after.pos;
  if (Object.keys(changed).length === 0 && !moved) return null;
  if (!moved && b.type === "freedraw" && grew(a.points, b.points)) {
    const more = b.points.slice((a.points as unknown[]).length);
    const old = Array.isArray(a.pressures) ? a.pressures : [];
    const pressures = Array.isArray(b.pressures) ? b.pressures : [];
    if (pressures.length >= old.length) {
      delete changed.points;
      delete changed.pressures;
      return [t, "+", b.id, more, pressures.slice(old.length), changed];
    }
  }
  return moved ? [t, "p", b.id, changed, after.pos] : [t, "p", b.id, changed];
}

function numbers(v: unknown, count: number): number[] | null {
  return Array.isArray(v) &&
    v.length === count &&
    v.every((n) => typeof n === "number" && Number.isFinite(n))
    ? v.map((n) => Math.round(n as number))
    : null;
}

/** Writes down one lesson. It outlives the open board: everyone may close it for a while. */
class Capture {
  private known = new Map<string, Known>();
  private files = new Set<string>();
  private paper = "plain";
  private lines: string[] = [];
  private seq = 0;
  private bytes: number;
  private readonly base: number;
  private readonly run: number;
  private doc: Document | null = null;
  private dirty = false;
  private view = "";
  private pointer = "null";
  private lookedAt = 0;
  private writing: Promise<void> = Promise.resolve();
  /** Packed, and not yet in the database. */
  private unsaved: { seq: number; data: Uint8Array }[] = [];
  private flushedAt = 0;
  done = false;

  readonly replay: LiveReplay;
  private readonly store: ReplayStore;
  private readonly lookOf: () => Look | undefined;

  constructor(replay: LiveReplay, store: ReplayStore, lookOf: () => Look | undefined) {
    this.replay = replay;
    this.store = store;
    this.lookOf = lookOf;
    this.base = Date.now() - replay.sinceMs;
    this.run = Math.max(0, Math.round(replay.sinceMs));
    this.bytes = replay.bytes;
    this.say(this.run, "x");
  }

  private say(t: number, ...rest: [string, ...unknown[]]) {
    this.lines.push(JSON.stringify([t, ...rest]));
  }
  private readonly onChange = () => {
    this.dirty = true;
  };

  attach(doc: Document | null) {
    if (doc === this.doc) return;
    this.doc?.off("update", this.onChange);
    this.doc = doc;
    doc?.on("update", this.onChange);
    this.dirty = doc !== null;
  }

  tick(now = Date.now()) {
    if (this.done) return;
    const t = Math.max(0, Math.round(now - this.base));
    if (this.dirty && this.doc) {
      this.dirty = false;
      this.compare(this.doc, t);
    }
    if (now - this.lookedAt >= LOOK_MS) {
      this.lookedAt = now;
      const look = this.lookOf();
      if (look?.view && String(look.view) !== this.view) {
        this.view = String(look.view);
        this.say(t, "v", ...look.view);
      }
      const pointer = JSON.stringify(look?.pointer ?? null);
      if (pointer !== this.pointer) {
        this.pointer = pointer;
        this.say(t, "c", ...(look?.pointer ?? []));
      }
    }
    if (now - this.flushedAt >= FLUSH_MS) {
      this.flushedAt = now;
      void this.flush();
    }
  }

  /** Nobody has the board open: what is on it is known from where it is saved. */
  read(state: Uint8Array) {
    const doc = new Y.Doc();
    if (state.length > 0) Y.applyUpdate(doc, state);
    this.compare(doc, this.run);
    doc.destroy();
  }

  private compare(doc: Y.Doc, t: number) {
    const seen = new Set<string>();
    const assets = doc.getMap<{ id: string; dataURL?: string; mimeType?: string }>("assets");
    const paper = doc.getMap("look").get("paper");
    if (typeof paper === "string" && paper !== this.paper) {
      this.paper = paper;
      this.say(t, "l", paper);
    }
    for (const entry of doc.getArray("elements")) {
      if (!(entry instanceof Y.Map)) continue;
      const raw = entry.get("el") as El | undefined;
      if (!raw || typeof raw.id !== "string" || raw.isDeleted) continue;
      seen.add(raw.id);
      const pos = String(entry.get("pos") ?? "");
      const file = typeof raw.fileId === "string" ? raw.fileId : null;
      const asset = file && !this.files.has(file) ? assets.get(file) : undefined;
      if (file && asset) {
        this.files.add(file);
        this.say(t, "a", { id: file, mimeType: asset.mimeType, dataURL: asset.dataURL });
      }
      const old = this.known.get(raw.id);
      if (old && old.version === raw.version && old.nonce === raw.versionNonce && old.pos === pos)
        continue;
      const next = { pos, version: raw.version, nonce: raw.versionNonce, el: clean(raw) };
      this.known.set(raw.id, next);
      if (!old) this.say(t, "s", pos, next.el);
      else {
        const change = changeOf(t, old, next);
        if (change) this.lines.push(JSON.stringify(change));
      }
    }
    const gone = [...this.known.keys()].filter((id) => !seen.has(id));
    if (gone.length > 0) {
      gone.forEach((id) => this.known.delete(id));
      this.say(t, "d", gone);
    }
  }

  /** Puts what was written down into the database. What fails is kept and tried again. */
  flush(): Promise<void> {
    this.writing = this.writing.then(async () => {
      if (this.done) return;
      if (this.lines.length > 0) {
        const text = this.lines.join("\n") + "\n";
        this.lines = [];
        const data = await pack(text);
        this.bytes += data.length;
        if (this.bytes > MAX_REPLAY_BOARD_BYTES) {
          console.error(JSON.stringify({ level: "warn", event: "replay_board_too_big" }));
          return this.stop();
        }
        this.unsaved.push({ seq: this.seq++, data });
      }
      try {
        while (this.unsaved[0]) {
          const { seq, data } = this.unsaved[0];
          if (!(await this.store.add(this.replay.id, this.run, seq, data))) return this.stop();
          this.unsaved.shift();
        }
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        console.error(JSON.stringify({ level: "warn", event: "replay_not_saved", error: text }));
      }
    });
    return this.writing;
  }

  stop() {
    this.done = true;
    this.attach(null);
    this.lines = [];
    this.unsaved = [];
  }
}

export function replayKeeper(
  store: ReplayStore | undefined,
  openBoard: (boardId: string) => Document | undefined,
  load: (boardId: string) => Promise<Uint8Array | null>,
) {
  const captures = new Map<string, Capture>();
  /** Where each person looks and points, by board. Only what their own connection said. */
  const looks = new Map<string, Map<string, Look>>();

  const timer = setInterval(() => {
    for (const [board, c] of captures) {
      if (c.done) captures.delete(board);
      else c.tick();
    }
  }, TICK_MS);
  timer.unref();

  /** Begins, goes on or ends according to the database, with everything until now written. */
  async function sync(boardId: string, opened?: Document): Promise<void> {
    if (!store) return;
    const live = await store.live(boardId);
    let c = captures.get(boardId);
    if (c && (c.done || c.replay.id !== live?.id)) {
      captures.delete(boardId);
      // The last strokes from before the end still belong to it.
      await c.flush();
      c.stop();
      c = undefined;
    }
    if (!live) return;
    if (!c) {
      c = new Capture(live, store, () => looks.get(boardId)?.get(live.author));
      captures.set(boardId, c);
      if (!opened && !openBoard(boardId)) {
        const state = await load(boardId);
        if (state) c.read(state);
      }
    }
    c.attach(opened ?? openBoard(boardId) ?? null);
    c.tick();
    await c.flush();
  }

  return {
    sync,
    /** Everyone seems to have closed the board: what they drew last is written down first. */
    closing(boardId: string) {
      captures.get(boardId)?.tick();
    },
    closed(boardId: string) {
      if (openBoard(boardId)) return;
      looks.delete(boardId);
      captures.get(boardId)?.attach(null);
    },
    look(boardId: string, subject: string, clients: number[], states: Map<number, unknown>) {
      const all = looks.get(boardId) ?? new Map<string, Look>();
      looks.set(boardId, all);
      for (const client of clients) {
        const s = states.get(client) as { view?: unknown; pointer?: unknown } | undefined;
        const p = s?.pointer as { x?: unknown; y?: unknown; tool?: unknown } | null | undefined;
        const at = numbers([p?.x, p?.y], 2);
        const view = numbers(s?.view, 4);
        if (!at && !view) continue;
        all.set(subject, {
          client,
          view: view ?? all.get(subject)?.view ?? null,
          pointer: at && [...at, p?.tool === "laser" ? 1 : 0],
        });
      }
    },
    /** Someone's page was closed: they do not point at anything any more. */
    left(boardId: string, clients: number[]) {
      for (const l of looks.get(boardId)?.values() ?? [])
        if (clients.includes(l.client)) l.pointer = null;
    },
    async stop() {
      clearInterval(timer);
      await Promise.all(
        [...captures.values()].map((c) => {
          c.tick();
          return c.flush();
        }),
      );
    },
  };
}
