import { createHmac } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import * as Y from "yjs";
import { changeOf, type LiveReplay, type ReplayEvent } from "./replay.ts";
import { createCollabServer } from "./server.ts";
import { memoryStore } from "./store.ts";

const SECRET = "test-secret-0123456789abcdef0123456789"; // gitleaks:allow (test value, not a secret)
const ORIGIN = "http://app.test";

let live: (LiveReplay & { board: string; startedAt: number }) | null = null;
let parts: { id: string; run: number; seq: number; data: Uint8Array }[] = [];
let broken = false;
const server = createCollabServer({
  secret: SECRET,
  appOrigin: ORIGIN,
  port: 0,
  store: memoryStore(new Map([["b1", new Uint8Array()]]), {
    live: async (board) =>
      live && live.board === board ? { ...live, sinceMs: Date.now() - live.startedAt } : null,
    add: async (id, run, seq, data) => {
      if (broken) throw new Error("no database");
      if (live?.id !== id) return false;
      parts.push({ id, run, seq, data });
      return true;
    },
  }),
});

const events = () =>
  [...parts]
    .sort((a, b) => a.run - b.run || a.seq - b.seq)
    .flatMap((p) => gunzipSync(p.data).toString().trim().split("\n"))
    .map((l) => JSON.parse(l) as ReplayEvent);

const drawn = () => events().filter((e) => e[1] !== "c");

function person(subject: string) {
  const claims = { b: "b1", s: subject, n: subject, r: "edit", e: Date.now() / 1000 + 60 };
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const doc = new Y.Doc();
  let synced = false;
  const provider = new HocuspocusProvider({
    url: `ws://127.0.0.1:${server.address.port}`,
    name: "board:b1",
    document: doc,
    token: `${body}.${createHmac("sha256", SECRET).update(body).digest("base64url")}`,
    WebSocketPolyfill: class extends WebSocket {
      constructor(address: string, protocols?: string | string[]) {
        super(address, protocols, { origin: ORIGIN });
      }
    },
    onSynced: () => (synced = true),
  });
  return {
    doc,
    provider,
    ready: () => until(() => synced),
    draw(el: Record<string, unknown>, pos = "a0") {
      const list = doc.getArray<Y.Map<unknown>>("elements");
      const old = list.toArray().find((e) => (e.get("el") as { id: string }).id === el.id);
      if (old) old.set("el", el);
      else list.push([new Y.Map(Object.entries({ pos, el }))]);
    },
  };
}
async function until(check: () => boolean, ms = 4000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function tell(mac?: string) {
  const ts = String(Math.floor(Date.now() / 1000));
  const good = createHmac("sha256", SECRET).update(`/internal/replay\nb1\n${ts}`).digest("hex");
  const url = `http://127.0.0.1:${server.address.port}/internal/replay?board=b1&ts=${ts}`;
  return (await fetch(`${url}&mac=${mac ?? good}`, { method: "POST" })).status;
}
const begin = (id: string) => {
  live = { id, board: "b1", author: "teacher", sinceMs: 0, bytes: 0, startedAt: Date.now() };
  parts = [];
};

beforeAll(() => server.listen());
afterAll(async () => {
  await server.destroy();
});

describe("what happens on a whiteboard while a lesson is kept", () => {
  it("writes nothing unless a lesson is being kept, and takes orders only from the web app", async () => {
    const p = person("teacher");
    await p.ready();
    p.draw({ id: "early", type: "rectangle", version: 1, x: 1 });
    expect(await tell("00")).toBe(403);
    expect(await tell()).toBe(204);
    await pause(200);
    expect(parts).toEqual([]);
    p.provider.destroy();
  });

  it("begins with what is there, then keeps every change with its moment", async () => {
    const teacher = person("teacher");
    const student = person("student");
    await Promise.all([teacher.ready(), student.ready()]);
    begin("r1");
    expect(await tell()).toBe(204);
    expect(events()[0]!.slice(1)).toEqual(["x"]);
    expect(events()[1]!.slice(1)).toEqual(["s", "a0", { id: "early", type: "rectangle", x: 1 }]);

    teacher.draw({ id: "s", type: "freedraw", version: 1, points: [[0, 0]], pressures: [0.5] });
    await pause(250);
    teacher.draw({
      id: "s",
      type: "freedraw",
      version: 2,
      width: 9,
      points: [
        [0, 0],
        [3.14159, 2],
      ],
      pressures: [0.5, 0.6],
    });
    await pause(250);
    // What a student looks at and points to is nobody's business.
    student.provider.setAwarenessField("view", [9, 9, 9, 9]);
    student.provider.setAwarenessField("pointer", { x: 66, y: 66, tool: "pointer" });
    teacher.provider.setAwarenessField("view", [0, 0, 800, 600]);
    teacher.provider.setAwarenessField("pointer", { x: 5, y: 6, tool: "laser" });
    await pause(450);
    student.doc.getArray("elements").delete(0);
    teacher.doc.getMap("look").set("paper", "squared");
    await pause(250);
    expect(await tell()).toBe(204);

    const seen = events();
    const stroke = seen.filter((e) => e[2] === "s" || (e[3] as { id?: string })?.id === "s");
    expect(stroke.map((e) => e[1])).toEqual(["s", "+"]);
    expect(stroke[1]!.slice(2)).toEqual(["s", [[3.14, 2]], [0.6], { width: 9 }]);
    expect(stroke[1]![0]).toBeGreaterThan(stroke[0]![0]);
    expect(seen.filter((e) => e[1] === "v").map((e) => e.slice(2))).toEqual([[0, 0, 800, 600]]);
    expect(seen.filter((e) => e[1] === "c").map((e) => e.slice(2))).toEqual([[5, 6, 1]]);
    expect(seen.find((e) => e[1] === "d")![2]).toEqual(["early"]);
    expect(seen.find((e) => e[1] === "l")![2]).toBe("squared");
    expect(JSON.stringify(seen)).not.toContain("version");
    expect(seen.map((e) => e[0])).toEqual(seen.map((e) => e[0]).sort((a, b) => a - b));

    // It goes on after everyone closed the board and one came back, without starting over.
    teacher.provider.destroy();
    student.provider.destroy();
    await until(() => server.hocuspocus.getDocumentsCount() === 0, 6000);
    const again = person("teacher");
    await again.ready();
    again.draw({ id: "late", type: "ellipse", version: 1 }, "a1");
    await pause(250);
    await tell();
    expect(events().filter((e) => e[1] === "x")).toHaveLength(1);
    expect(drawn().at(-1)!.slice(1, 4)).toEqual(["s", "a1", { id: "late", type: "ellipse" }]);

    // The database was away for a moment: nothing is missing afterwards.
    broken = true;
    again.draw({ id: "late", type: "ellipse", version: 2, x: 7 }, "a1");
    await pause(250);
    await tell();
    broken = false;
    await tell();
    expect(drawn().at(-1)!.slice(1)).toEqual(["p", "late", { x: 7 }]);

    // Over: what is drawn now is not kept.
    live = null;
    const count = parts.length;
    await tell();
    again.draw({ id: "secret", type: "ellipse", version: 1 }, "a2");
    await pause(300);
    await tell();
    expect(parts).toHaveLength(count);
    again.provider.destroy();
  }, 20_000);

  it("knows what is on a board that nobody has open", async () => {
    await until(() => server.hocuspocus.getDocumentsCount() === 0, 6000);
    begin("r2");
    await tell();
    const there = drawn().flatMap((e) => (e[1] === "s" ? (e[3] as { id: string }).id : []));
    expect(there).toEqual(["s", "late", "secret"]);
    live = null;
  });

  it("says only what changed", () => {
    const el = { id: "a", type: "freedraw", points: [[0, 0]], pressures: [], x: 1, link: "u" };
    const at = (el: Record<string, unknown> & { id: string }, pos = "a") => ({ pos, el });
    expect(changeOf(5, at(el), at({ ...el }))).toBeNull();
    expect(changeOf(5, at(el), at(el, "b"))).toEqual([5, "p", "a", {}, "b"]);
    expect(changeOf(5, at(el), at({ ...el, link: undefined }))).toEqual([
      5,
      "p",
      "a",
      { link: null },
    ]);
    const redrawn = {
      ...el,
      points: [
        [1, 1],
        [2, 2],
      ],
    };
    expect(changeOf(5, at(el), at(redrawn))).toEqual([5, "p", "a", { points: redrawn.points }]);
  });
});
