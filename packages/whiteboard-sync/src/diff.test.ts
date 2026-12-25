import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  applyAssetOperations,
  applyElementOperations,
  changedIds,
  getDeltaOperationsForElements,
  knownElements,
  withoutErased,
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
  it("deletes the chosen elements, also when they were moved to the back", () => {
    const a = side();
    const b = side();
    link(a.doc, b.doc);
    const el = (id: string) => ({ id, version: 1 });
    a.write(["s1", "s2", "s3", "s4", "s5"].map(el));
    a.write(["s4", "s1", "s2", "s3", "s5"].map(el));
    a.write(["s2", "s3", "s5"].map(el));
    expect(a.read().map((e) => e.id)).toEqual(["s2", "s3", "s5"]);
    expect(b.read().map((e) => e.id)).toEqual(["s2", "s3", "s5"]);
  });
  it("puts new things below old ones, such as a frame around a drawing, again and again", () => {
    // The browser test that filmed a board with two frames stopped here with "a >= b" (D-099).
    const a = side();
    let on: El[] = [];
    let seed = 7;
    const below = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let step = 0; step < 300; step++) {
      const next = on.map((e) => ({ ...e }));
      const fresh = Array.from({ length: below(4) }, (_, i) => ({
        id: `${step}-${i}`,
        version: 1,
      }));
      for (const e of fresh) next.splice(below(next.length + 1), 0, e);
      if (next.length > 2 && below(3) === 0) {
        const [moved] = next.splice(below(next.length), 1);
        next.splice(below(next.length + 1), 0, moved!);
      }
      if (next.length > 12) next.splice(below(6), 5);
      a.write(next);
      on = next;
      expect(a.read().map((e) => e.id)).toEqual(on.map((e) => e.id));
    }
  });
  it("moves something between two things that two people added at the same moment", () => {
    const a = side();
    const b = side();
    const el = (id: string) => ({ id, version: 1 });
    a.write([el("a1")]);
    b.write([el("b1"), el("b2")]);
    Y.applyUpdate(a.doc, Y.encodeStateAsUpdate(b.doc));
    a.resync();
    const [first, second, third] = a.read().map((e) => el(e.id));
    a.write([first!, third!, second!]);
    a.write([first!, second!, third!]);
    a.write([first!, el("new"), second!, third!]);
    expect(a.read().map((e) => e.id)).toEqual([first!.id, "new", second!.id, third!.id]);
  });
  it("deletes the chosen elements of two people who drew at the same time", () => {
    const a = side();
    const b = side();
    const el = (id: string) => ({ id, version: 1 });
    a.write(["a1", "a2", "a3"].map(el));
    b.write(["b1", "b2", "b3"].map(el));
    const [ua, ub] = [Y.encodeStateAsUpdate(a.doc), Y.encodeStateAsUpdate(b.doc)];
    Y.applyUpdate(a.doc, ub, "remote");
    Y.applyUpdate(b.doc, ua, "remote");
    link(a.doc, b.doc);
    a.resync();
    a.write(a.read().filter((e) => !["a1", "b1"].includes(e.id)));
    expect([...a.read().map((e) => e.id)].sort()).toEqual(["a2", "a3", "b2", "b3"]);
    expect([...b.read().map((e) => e.id)].sort()).toEqual(["a2", "a3", "b2", "b3"]);
  });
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

  it("goes on when an undo left an entry with nothing in it", () => {
    const a = side();
    const b = side();
    link(a.doc, b.doc);
    a.write(["a", "b"].map((id) => ({ id, version: 1 })));
    b.resync();
    const seen: string[][] = [];
    b.arr.observeDeep((events) => seen.push([...changedIds(events)]));
    a.arr.get(0).delete("el");
    expect(seen).toEqual([[]]);
    expect(b.read().map((e) => e.id)).toEqual(["b"]);
    b.resync();
    b.write([
      { id: "b", version: 2 },
      { id: "c", version: 1 },
    ]);
    expect(seen.at(-1)).toEqual(["b"]);
    expect(a.read()).toEqual(b.read());
    expect(a.read().map((e) => e.id)).toEqual(["b", "c"]);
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

describe("pictures taken off a board", () => {
  it("are not in what is copied, and the ones on it are", () => {
    const doc = new Y.Doc();
    const assets = doc.getMap<{ id: string; dataURL: string }>("assets");
    const [on, off] = ["ON".repeat(400), "OFF".repeat(400)];
    applyAssetOperations(
      assets,
      [
        { type: "append", id: "f1", asset: { id: "f1", dataURL: on } },
        { type: "append", id: "f2", asset: { id: "f2", dataURL: off } },
      ],
      "local",
    );
    const entry = new Y.Map<unknown>();
    entry.set("pos", "a0");
    entry.set("el", { id: "a", version: 1, fileId: "f1" });
    doc.getArray<YElement>("elements").push([entry]);
    const kept = withoutErased(Y.encodeStateAsUpdate(doc));
    const text = Buffer.from(kept).toString("latin1");
    expect(text).toContain(on);
    expect(text).not.toContain(off);
  });

  it("starts a copy without the timer or vote of the first, and on the same paper", () => {
    const doc = new Y.Doc();
    doc.getMap("live").set("timer", { endsAt: 5 });
    doc.getMap("look").set("paper", "squared");
    const copy = new Y.Doc();
    Y.applyUpdate(copy, withoutErased(Y.encodeStateAsUpdate(doc)));
    expect(copy.getMap("live").size).toBe(0);
    expect(copy.getMap("look").get("paper")).toBe("squared");
  });
});
