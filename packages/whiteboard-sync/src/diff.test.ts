import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  applyAssetOperations,
  applyElementOperations,
  getDeltaOperationsForAssets,
  getDeltaOperationsForElements,
  knownElements,
  yjsToElements,
  type KnownElement,
  type YElement,
} from "./diff";

type El = { id: string; version: number; x?: number };

/** One person's side: their element list, what they last synced, and their Y.Doc. */
function side() {
  const doc = new Y.Doc();
  const arr = doc.getArray<YElement>("elements");
  let known: KnownElement[] = [];
  return {
    doc,
    arr,
    write(elements: El[]) {
      const res = getDeltaOperationsForElements(known, elements);
      known = res.lastKnownElements;
      applyElementOperations(arr, res.operations, "local");
      return res.operations;
    },
    read: () => yjsToElements<El>(arr),
    resync() {
      known = knownElements(arr);
    },
  };
}

function link(a: Y.Doc, b: Y.Doc) {
  a.on("update", (u: Uint8Array, origin: unknown) => {
    if (origin !== "remote") Y.applyUpdate(b, u, "remote");
  });
  b.on("update", (u: Uint8Array, origin: unknown) => {
    if (origin !== "remote") Y.applyUpdate(a, u, "remote");
  });
}

describe("element diff", () => {
  it("adds elements in order and syncs them to another document", () => {
    const a = side();
    const b = side();
    link(a.doc, b.doc);
    const ops = a.write([
      { id: "r1", version: 1 },
      { id: "r2", version: 1 },
    ]);
    expect(ops.map((o) => o.type)).toEqual(["bulkAppend"]);
    expect(b.read().map((e) => e.id)).toEqual(["r1", "r2"]);
  });

  it("sends only changed elements as updates", () => {
    const a = side();
    a.write([
      { id: "r1", version: 1 },
      { id: "r2", version: 1 },
    ]);
    const ops = a.write([
      { id: "r1", version: 1 },
      { id: "r2", version: 2, x: 10 },
    ]);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ type: "update", id: "r2" });
    expect(a.read()[1]).toMatchObject({ id: "r2", version: 2, x: 10 });
  });

  it("deletes removed elements, including runs of them", () => {
    const a = side();
    a.write(["a", "b", "c", "d", "e"].map((id) => ({ id, version: 1 })));
    a.write([
      { id: "a", version: 1 },
      { id: "e", version: 1 },
    ]);
    expect(a.read().map((e) => e.id)).toEqual(["a", "e"]);
  });

  it("keeps z-order changes (bring to front)", () => {
    const a = side();
    const b = side();
    link(a.doc, b.doc);
    a.write(["a", "b", "c"].map((id) => ({ id, version: 1 })));
    const ops = a.write(["b", "c", "a"].map((id) => ({ id, version: 1 })));
    expect(ops.some((o) => o.type === "move")).toBe(true);
    expect(b.read().map((e) => e.id)).toEqual(["b", "c", "a"]);
  });

  it("merges edits from two people", () => {
    const a = side();
    const b = side();
    link(a.doc, b.doc);
    a.write([{ id: "a", version: 1 }]);
    b.resync();
    b.write([
      { id: "a", version: 1 },
      { id: "b", version: 1 },
    ]);
    a.resync();
    a.write([
      { id: "a", version: 2 },
      { id: "b", version: 1 },
      { id: "c", version: 1 },
    ]);
    expect(b.read()).toEqual(a.read());
    expect(b.read().map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(b.read()[0].version).toBe(2);
  });

  it("survives a reload from the saved state", () => {
    const a = side();
    a.write(["a", "b"].map((id) => ({ id, version: 1 })));
    const saved = Y.encodeStateAsUpdate(a.doc);
    const restored = new Y.Doc();
    Y.applyUpdate(restored, saved);
    expect(yjsToElements<El>(restored.getArray<YElement>("elements")).map((e) => e.id)).toEqual([
      "a",
      "b",
    ]);
  });
});

describe("asset diff", () => {
  it("appends new files and deletes missing ones", () => {
    const doc = new Y.Doc();
    const assets = doc.getMap<{ id: string }>("assets");
    let known = new Set<string>();
    let res = getDeltaOperationsForAssets(known, { f1: { id: "f1" }, f2: { id: "f2" } });
    known = res.lastKnownFileIds;
    applyAssetOperations(assets, res.operations, "local");
    expect([...assets.keys()].sort()).toEqual(["f1", "f2"]);
    res = getDeltaOperationsForAssets(known, { f2: { id: "f2" } });
    expect(res.operations).toEqual([{ type: "delete", id: "f1" }]);
    applyAssetOperations(assets, res.operations, "local");
    expect([...assets.keys()]).toEqual(["f2"]);
  });
});
