import { createHmac } from "node:crypto";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import * as Y from "yjs";
import { createCollabServer, withoutErasedPictures } from "./server.ts";
import { AUTO_BYTES_KEPT, memoryStore, versionsToDrop } from "./store.ts";
import type { BoardTicket } from "./token.ts";

const SECRET = "test-secret-0123456789abcdef0123456789"; // gitleaks:allow (test value, not a secret)
const ORIGIN = "http://app.test";
const boards = new Map<string, Uint8Array>([
  ["b1", new Uint8Array()],
  ["b2", new Uint8Array()],
]);
/** Stands in for the web app's answer about who may be connected. */
let access: ((b: string, s: string) => string) | null = null;
const server = createCollabServer({
  checkAccess: async (checks) => (access ? checks.map((c) => access!(c.b, c.s)) : null),
  secret: SECRET,
  appOrigin: ORIGIN,
  store: memoryStore(boards),
  port: 0,
});
let url = "";

function ticket(claims: Partial<BoardTicket>, secret = SECRET): string {
  const full = { b: "b1", s: "u1", n: "Ada", r: "edit", e: Date.now() / 1000 + 60, ...claims };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

/** A browser-like socket that sends an Origin header. */
function socketFrom(origin: string) {
  return class extends WebSocket {
    constructor(address: string, protocols?: string | string[]) {
      super(address, protocols, { origin });
    }
  };
}

function connect(
  token: string | (() => string),
  opts: { name?: string; origin?: string; retry?: boolean } = {},
) {
  const doc = new Y.Doc();
  const events = { authFailed: false, synced: false };
  const provider = new HocuspocusProvider({
    url,
    name: opts.name ?? "board:b1",
    document: doc,
    token,
    WebSocketPolyfill: socketFrom(opts.origin ?? ORIGIN),
    maxAttempts: opts.retry ? 0 : 1,
    delay: 50,
    minDelay: 50,
    onAuthenticationFailed: () => {
      events.authFailed = true;
    },
    onSynced: () => {
      events.synced = true;
    },
  });
  return { doc, provider, events };
}

async function until(check: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
}

beforeAll(async () => {
  await server.listen();
  url = `ws://127.0.0.1:${server.address.port}`;
});
afterAll(async () => {
  await server.destroy();
});

describe("whiteboard sync server", () => {
  it("syncs edits between two people and saves them", async () => {
    const a = connect(ticket({ s: "u1" }));
    const b = connect(ticket({ s: "u2", n: "Grace" }));
    await until(() => a.events.synced && b.events.synced);
    a.doc.getArray("elements").push(["hello"]);
    await until(() => b.doc.getArray("elements").length === 1);
    expect(b.doc.getArray("elements").get(0)).toBe("hello");
    a.provider.destroy();
    b.provider.destroy();
    // Last person left: the board is saved.
    await until(() => (boards.get("b1")?.length ?? 0) > 2);
    const saved = new Y.Doc();
    Y.applyUpdate(saved, boards.get("b1")!);
    expect(saved.getArray("elements").toArray()).toEqual(["hello"]);
  });

  it("never applies changes from a viewer", async () => {
    const editor = connect(ticket({ b: "b2", s: "u1" }), { name: "board:b2" });
    const viewer = connect(ticket({ b: "b2", s: "u3", r: "view" }), { name: "board:b2" });
    await until(() => editor.events.synced && viewer.events.synced);
    viewer.doc.getArray("elements").push(["sneaky"]);
    editor.doc.getArray("elements").push(["real"]);
    await until(() => viewer.doc.getArray("elements").toArray().includes("real"));
    await new Promise((r) => setTimeout(r, 200));
    expect(editor.doc.getArray("elements").toArray()).toEqual(["real"]);
    editor.provider.destroy();
    viewer.provider.destroy();
  });

  it("refuses a ticket for another board, a forged or expired ticket", async () => {
    const wrongBoard = connect(ticket({ b: "b2" }), { name: "board:b1" });
    const forged = connect(ticket({}, "not-the-secret"));
    const expired = connect(ticket({ e: 1 }));
    await until(
      () => wrongBoard.events.authFailed && forged.events.authFailed && expired.events.authFailed,
    );
    for (const c of [wrongBoard, forged, expired]) {
      expect(c.events.synced).toBe(false);
      c.provider.destroy();
    }
  });

  it("refuses a board that does not exist", async () => {
    const c = connect(ticket({ b: "missing" }), { name: "board:missing" });
    await new Promise((r) => setTimeout(r, 400));
    expect(c.events.synced).toBe(false);
    c.provider.destroy();
  });

  it("refuses connections from another site", async () => {
    const c = connect(ticket({}), { origin: "https://evil.example" });
    await new Promise((r) => setTimeout(r, 400));
    expect(c.events.synced).toBe(false);
    c.provider.destroy();
  });

  it("keeps syncing after the web app closes a board's connections", async () => {
    let tickets = 0;
    const a = connect(() => (tickets++, ticket({ s: "u1" })), { retry: true });
    const b = connect(() => ticket({ s: "u2" }), { retry: true });
    await until(() => a.events.synced && b.events.synced);
    const http = `http://127.0.0.1:${server.address.port}`;
    const ts = String(Math.floor(Date.now() / 1000));
    const mac = createHmac("sha256", SECRET).update(`/internal/close\nb1\n${ts}`).digest("hex");
    await fetch(`${http}/internal/close?board=b1&ts=${ts}&mac=${mac}`, { method: "POST" });
    await new Promise((r) => setTimeout(r, 300));
    await until(() => a.provider.isSynced && b.provider.isSynced, 5000);
    b.doc.getArray("elements").push(["after-close"]);
    await until(() => a.doc.getArray("elements").toArray().includes("after-close"), 5000);
    // It asked for a fresh ticket when it reconnected.
    expect(tickets).toBeGreaterThan(1);
    a.provider.destroy();
    b.provider.destroy();
  });

  it("closes only the connections whose access changed", async () => {
    const stays = connect(ticket({ s: "stays" }));
    const gone = connect(ticket({ s: "gone" }));
    const demoted = connect(ticket({ s: "demoted" }));
    const all = [stays, gone, demoted];
    await until(() => all.every((c) => c.events.synced));
    // The web app cannot answer: nobody is thrown out.
    access = null;
    expect(await server.recheckAccess()).toBe(0);
    access = (_b, s) => (s === "gone" ? "none" : s === "demoted" ? "view" : "edit");
    expect(await server.recheckAccess()).toBe(2);
    await until(() => !gone.provider.isSynced && !demoted.provider.isSynced);
    expect(stays.provider.isSynced).toBe(true);
    access = null;
    all.forEach((c) => c.provider.destroy());
  });

  it("closes every board of one person, with a valid signature only", async () => {
    const mine = connect(ticket({ s: "u7" }));
    const other = connect(ticket({ s: "u8" }));
    await until(() => mine.events.synced && other.events.synced);
    const http = `http://127.0.0.1:${server.address.port}/internal/close-subject`;
    const ts = String(Math.floor(Date.now() / 1000));
    const sign = (s: string) =>
      createHmac("sha256", SECRET).update(`/internal/close-subject\n${s}\n${ts}`).digest("hex");
    const bad = await fetch(`${http}?subject=u7&ts=${ts}&mac=${sign("u8")}`, { method: "POST" });
    expect(bad.status).toBe(403);
    expect(mine.provider.isSynced).toBe(true);
    const ok = await fetch(`${http}?subject=u7&ts=${ts}&mac=${sign("u7")}`, { method: "POST" });
    expect(ok.status).toBe(204);
    await until(() => !mine.provider.isSynced);
    expect(other.provider.isSynced).toBe(true);
    mine.provider.destroy();
    other.provider.destroy();
  });

  it("answers health checks and checks signatures on internal requests", async () => {
    const http = `http://127.0.0.1:${server.address.port}`;
    expect(await (await fetch(`${http}/health`)).text()).toBe("ok");
    const ts = String(Math.floor(Date.now() / 1000));
    const mac = createHmac("sha256", SECRET).update(`/internal/close\nb1\n${ts}`).digest("hex");
    const ok = await fetch(`${http}/internal/close?board=b1&ts=${ts}&mac=${mac}`, {
      method: "POST",
    });
    expect(ok.status).toBe(204);
    const bad = await fetch(`${http}/internal/close?board=b1&ts=${ts}&mac=00`, { method: "POST" });
    expect(bad.status).toBe(403);
    const smac = createHmac("sha256", SECRET).update(`/internal/stats\n\n${ts}`).digest("hex");
    const stats = await fetch(`${http}/internal/stats?ts=${ts}&mac=${smac}`);
    expect(stats.status).toBe(200);
    expect(await stats.json()).toEqual({
      boards: expect.any(Number),
      connections: expect.any(Number),
      unsaved: 0,
    });
    expect((await fetch(`${http}/internal/stats?ts=${ts}&mac=00`)).status).toBe(403);
    expect((await fetch(`${http}/other`)).status).toBe(404);
  });

  it("does not save pictures that were taken off the board", () => {
    const doc = new Y.Doc();
    const assets = doc.getMap("assets");
    assets.set("on", { dataURL: "ON".repeat(400) });
    assets.set("off", { dataURL: "OFF".repeat(400) });
    const entry = new Y.Map();
    entry.set("el", { id: "a", fileId: "on" });
    doc.getArray("elements").push([entry]);
    const text = Buffer.from(withoutErasedPictures(doc)).toString("latin1");
    expect(text).toContain("ONON");
    expect(text).not.toContain("OFFOFF");
    // Whoever has the board open can still undo.
    expect(assets.has("off")).toBe(true);
  });

  it("keeps a drawing until it is saved, also when everyone has left", async () => {
    const kept = new Map<string, Uint8Array>([["b1", new Uint8Array()]]);
    let broken = true;
    let tries = 0;
    const store = memoryStore(kept);
    const own = createCollabServer({
      secret: SECRET,
      appOrigin: ORIGIN,
      port: 0,
      retrySaveMs: 50,
      store: {
        ...store,
        save: async (id, state) => {
          tries++;
          if (broken) throw new Error("no space left on device");
          await store.save(id, state);
        },
      },
    });
    own.hocuspocus.configuration.debounce = 20;
    await own.listen();
    const main = url;
    url = `ws://127.0.0.1:${own.address.port}`;
    const drawn = () => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, kept.get("b1")!);
      return doc.getArray("elements").toArray();
    };
    try {
      const a = connect(ticket({}));
      await until(() => a.events.synced);
      a.doc.getArray("elements").push(["one"]);
      await until(() => tries >= 2);
      a.provider.destroy();
      await until(() => own.hocuspocus.getConnectionsCount() === 0);
      const before = tries;
      await until(() => tries > before + 1);
      expect(own.hocuspocus.getDocumentsCount()).toBe(1);
      expect(own.hocuspocus.failedStores.size).toBe(1);
      broken = false;
      await until(() => own.hocuspocus.getDocumentsCount() === 0);
      expect(drawn()).toEqual(["one"]);

      // The same while the server is being stopped: it waits for the database.
      const b = connect(ticket({}));
      await until(() => b.events.synced);
      broken = true;
      b.doc.getArray("elements").push(["two"]);
      await until(() => own.hocuspocus.failedStores.size === 1);
      setTimeout(() => (broken = false), 150);
      await own.destroy();
      b.provider.destroy();
      expect(drawn()).toEqual(["one", "two"]);
    } finally {
      url = main;
      broken = false;
      await own.destroy();
    }
  });

  it("keeps versions from long ago as well as from today", () => {
    const start = Date.UTC(2026, 0, 1, 9);
    const DAY = 86_400_000;
    /** Six months of drawing, an hour a day, as the store does it: one more, then thin out. */
    const after = (bytes: number) => {
      let kept: { id: string; at: Date; bytes: number }[] = [];
      let now = start;
      for (let d = 0; d < 180; d++)
        for (let i = 0; i < 6; i++) {
          now = start + d * DAY + i * 600_000;
          kept.push({ id: `${now}`, at: new Date(now), bytes });
          const gone = new Set(versionsToDrop(kept, now));
          kept = kept.filter((v) => !gone.has(v.id));
        }
      return kept.map((v) => (now - v.at.getTime()) / DAY).sort((x, y) => x - y);
    };
    const small = after(1000);
    expect(small).toHaveLength(30);
    expect(small[0]).toBe(0);
    expect(small.filter((d) => d < 1).length).toBeGreaterThan(3);
    for (const [from, to] of [
      [1, 7],
      [7, 30],
      [30, 90],
      [90, 180],
    ])
      expect(small.filter((d) => d >= from! && d < to!).length).toBeGreaterThan(1);
    // Three of these fit. One is the newest, and one is from another day.
    const big = after(AUTO_BYTES_KEPT / 3);
    expect(big).toHaveLength(3);
    expect(big[0]).toBe(0);
    expect(big[1]).toBeGreaterThan(0);
    expect(big[2]).toBeGreaterThan(1);
    // Too big for two: the newest stays.
    const at = (ago: number, bytes: number) => ({ id: `${ago}`, at: new Date(start - ago), bytes });
    expect(versionsToDrop([at(0, AUTO_BYTES_KEPT * 2), at(DAY, 1)], start)).toEqual([`${DAY}`]);
  });
});
