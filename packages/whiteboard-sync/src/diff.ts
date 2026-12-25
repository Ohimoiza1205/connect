/*
 * Adapted from y-excalidraw 2.0.12 (https://github.com/RahulBadenkal/y-excalidraw),
 * Copyright (c) 2024 Rahul R Badenkal, MIT licence (see ../NOTICE.md).
 * Changes for Connect: TypeScript types for Excalidraw 0.18, the asset delete loop now walks the
 * Set it is given, and elements without a Yjs entry are skipped instead of throwing.
 */
import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";
import * as Y from "yjs";

/** The parts of an Excalidraw element the diff needs. */
export interface SyncElement {
  id: string;
  version: number;
}

/** What we last knew about an element in the shared document: its id, version and sort key. */
export interface KnownElement {
  id: string;
  version: number;
  pos: string;
}

export type ElementOperation<E extends SyncElement> =
  | { type: "update"; id: string; index: number; element: E }
  | { type: "append"; id: string; pos: string; element: E }
  | { type: "bulkAppend"; data: { id: string; pos: string; element: E }[] }
  | { type: "delete"; id: string; index: number }
  | { type: "bulkDelete"; id: string; index: number; data: { id: string; index: number }[] }
  | { type: "move"; id: string; fromIndex: number; toIndex: number; pos: string };

export type AssetOperation<A> =
  { type: "append"; id: string; asset: A } | { type: "delete"; id: string };

type Tracked = KnownElement & { index: number };

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  arr.splice(to, 0, arr.splice(from, 1)[0]);
  return arr;
}

/**
 * Works out the smallest set of operations that turns the last known element list into the new
 * one: updates (version changed), appends, deletes and moves (z-order changes).
 */
export function getDeltaOperationsForElements<E extends SyncElement>(
  lastKnownElements: readonly KnownElement[],
  newElements: readonly E[],
  bulkify = true,
): { operations: ElementOperation<E>[]; lastKnownElements: KnownElement[] } {
  const updates: ElementOperation<E>[] = [];
  const appends: Extract<ElementOperation<E>, { type: "append" }>[] = [];
  const deletes: Extract<ElementOperation<E>, { type: "delete" }>[] = [];
  const moves: ElementOperation<E>[] = [];

  let ids = lastKnownElements.map((x) => x.id);
  let idMap: Record<string, Tracked> = {};
  lastKnownElements.forEach((el, index) => {
    idMap[el.id] = { ...el, index };
  });
  const reindex = () => {
    const next: Record<string, Tracked> = {};
    ids.forEach((id, index) => {
      next[id] = { ...idMap[id], index };
    });
    idMap = next;
  };

  for (const el of newElements) {
    const old = idMap[el.id];
    if (!old) {
      const lastPos = idMap[ids[ids.length - 1]]?.pos ?? null;
      const pos = generateKeyBetween(lastPos, null);
      idMap[el.id] = { id: el.id, version: el.version, pos, index: ids.length };
      ids.push(el.id);
      appends.push({ type: "append", id: el.id, pos, element: el });
    } else if (el.version !== old.version) {
      idMap[el.id] = { ...old, version: el.version };
      updates.push({ type: "update", id: el.id, index: old.index, element: el });
    }
  }

  const present = new Set(newElements.map((x) => x.id));
  const kept: string[] = [];
  let running = 0;
  for (const id of ids) {
    if (!present.has(id)) {
      deletes.push({ type: "delete", index: running, id });
    } else {
      kept.push(id);
      running += 1;
    }
  }
  if (deletes.length > 0) {
    ids = kept;
    reindex();
  }

  for (let toIndex = 0; toIndex < newElements.length; toIndex++) {
    const id = newElements[toIndex].id;
    const fromIndex = idMap[id].index;
    if (toIndex === fromIndex) continue;
    let left: string | null;
    let right: string | null;
    if (fromIndex < toIndex) {
      left = idMap[ids[toIndex]]?.pos || null;
      right = idMap[ids[toIndex + 1]]?.pos || null;
    } else {
      left = idMap[ids[toIndex - 1]]?.pos || null;
      right = idMap[ids[toIndex]]?.pos || null;
    }
    ids = moveItem(ids, fromIndex, toIndex);
    // Two people who add something at the same moment give it the same key, and nothing fits
    // between two equal keys: those that follow with the key on the left get a new one too.
    let end = toIndex + 1;
    if (left !== null) while (end < ids.length && idMap[ids[end]].pos <= left) end++;
    if (end > toIndex + 1) right = idMap[ids[end]]?.pos ?? null;
    const keys = generateNKeysBetween(left, right, end - toIndex);
    keys.forEach((pos, i) => {
      idMap[ids[toIndex + i]].pos = pos;
      moves.push({
        type: "move",
        id: ids[toIndex + i],
        fromIndex: i === 0 ? fromIndex : toIndex + i,
        toIndex: toIndex + i,
        pos,
      });
    });
    reindex();
  }

  let operations: ElementOperation<E>[];
  if (bulkify) {
    const bulk: ElementOperation<E>[] = [];
    if (appends.length > 0) {
      bulk.push({
        type: "bulkAppend",
        data: appends.map(({ id, pos, element }) => ({ id, pos, element })),
      });
    }
    const bulkDeletes: Extract<ElementOperation<E>, { type: "bulkDelete" }>[] = [];
    let lastIndex: number | null = null;
    for (const op of deletes) {
      if (lastIndex === null || op.index > lastIndex) {
        bulkDeletes.push({
          type: "bulkDelete",
          index: op.index,
          id: op.id,
          data: [{ id: op.id, index: op.index }],
        });
        lastIndex = op.index;
      } else {
        bulkDeletes[bulkDeletes.length - 1].data.push({ id: op.id, index: op.index });
      }
    }
    operations = [...updates, ...bulk, ...bulkDeletes, ...moves];
  } else {
    operations = [...updates, ...appends, ...deletes, ...moves];
  }

  return {
    operations,
    lastKnownElements: ids.map((id) => {
      const { index: _index, ...rest } = idMap[id];
      return rest;
    }),
  };
}

/** Element entries in the shared array: { pos: sort key, el: Excalidraw element }. */
export type YElement = Y.Map<unknown>;

export function elementOf<E extends SyncElement>(entry: YElement): E {
  return entry.get("el") as E;
}

export function applyElementOperations<E extends SyncElement>(
  yElements: Y.Array<YElement>,
  operations: readonly ElementOperation<E>[],
  origin: unknown,
): void {
  const doc = yElements.doc;
  if (!doc) throw new Error("The element array is not part of a Y.Doc");
  doc.transact(() => {
    const indexOf: Record<string, number> = {};
    const refresh = () => {
      for (let i = 0; i < yElements.length; i++) {
        const el = elementIn(yElements.get(i));
        if (el) indexOf[el.id] = i;
      }
    };
    refresh();
    const entry = (pos: string, el: E) =>
      new Y.Map<unknown>(Object.entries({ pos, el: { ...el } }));
    for (const op of operations) {
      switch (op.type) {
        case "update": {
          const i = indexOf[op.id];
          if (i !== undefined) yElements.get(i).set("el", { ...op.element });
          break;
        }
        case "append":
          indexOf[op.id] = yElements.length;
          yElements.push([entry(op.pos, op.element)]);
          break;
        case "bulkAppend":
          op.data.forEach((d, i) => {
            indexOf[d.id] = yElements.length + i;
          });
          yElements.push(op.data.map((d) => entry(d.pos, d.element)));
          break;
        case "delete":
        case "bulkDelete": {
          // Each by its own place in the shared array. What is next to each other in drawing order
          // need not be here: strokes moved to the back, or drawn by two people at once, are not.
          const ids = op.type === "delete" ? [op.id] : op.data.map((d) => d.id);
          const places = ids.map((id) => indexOf[id]).filter((i) => i !== undefined);
          for (const i of places.sort((a, b) => b - a)) yElements.delete(i, 1);
          for (const k of Object.keys(indexOf)) delete indexOf[k];
          refresh();
          break;
        }
        case "move": {
          const i = indexOf[op.id];
          if (i !== undefined) yElements.get(i).set("pos", op.pos);
          break;
        }
      }
    }
  }, origin);
}

export function applyAssetOperations<A>(
  yAssets: Y.Map<A>,
  operations: readonly AssetOperation<A>[],
  origin: unknown,
): void {
  const doc = yAssets.doc;
  if (!doc) throw new Error("The asset map is not part of a Y.Doc");
  doc.transact(() => {
    for (const op of operations) {
      if (op.type === "append") yAssets.set(op.id, op.asset);
      else yAssets.delete(op.id);
    }
  }, origin);
}

/**
 * The element in an entry, or undefined. An undo that crosses with somebody else's change can leave
 * an entry with nothing in it. It is not on the board, and must never stop the board.
 */
const elementIn = (entry: YElement) => entry.get("el") as SyncElement | undefined;

/** Which elements a change was about. */
export function changedIds(events: readonly Y.YEvent<Y.AbstractType<unknown>>[]): Set<string> {
  const ids = events.map((e) =>
    e instanceof Y.YMapEvent ? elementIn(e.target as YElement)?.id : undefined,
  );
  return new Set(ids.filter((id) => id !== undefined));
}

/** Sort entries by their key, giving the elements in drawing order. */
export function sortedEntries(yElements: Y.Array<YElement>): YElement[] {
  const filled = yElements.toArray().filter((e) => elementIn(e));
  return filled.sort((a, b) => {
    const x = a.get("pos") as string;
    const y = b.get("pos") as string;
    return x > y ? 1 : x < y ? -1 : 0;
  });
}

export function yjsToElements<E extends SyncElement>(yElements: Y.Array<YElement>): E[] {
  return sortedEntries(yElements).map((x) => elementOf<E>(x));
}

export function knownElements(yElements: Y.Array<YElement>): KnownElement[] {
  return sortedEntries(yElements).map((x) => {
    const el = elementOf(x);
    return { id: el.id, version: el.version, pos: x.get("pos") as string };
  });
}

export function sameElements(
  a: readonly SyncElement[] | readonly KnownElement[],
  b: readonly SyncElement[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].version !== b[i].version) return false;
  }
  return true;
}

/**
 * A saved board without the pictures that were taken off it (see apps/collab/src/server.ts), and
 * without the timer, vote or round of ideas that was going on: a copy starts quietly.
 */
export function withoutErased(state: Uint8Array): Uint8Array {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    const assets = doc.getMap("assets");
    const shown = new Set(
      yjsToElements(doc.getArray<YElement>("elements")).map(
        (e) => (e as { fileId?: string | null }).fileId,
      ),
    );
    const erased = [...assets.keys()].filter((id) => !shown.has(id));
    const live = doc.getMap("live");
    if (erased.length === 0 && live.size === 0) return state;
    doc.transact(() => {
      erased.forEach((id) => assets.delete(id));
      [...live.keys()].forEach((k) => live.delete(k));
    });
    return Y.encodeStateAsUpdate(doc);
  } finally {
    doc.destroy();
  }
}
