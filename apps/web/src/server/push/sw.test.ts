import { readFileSync } from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

/** public/sw.js, run against a small stand-in for the browser. */
const code = readFileSync(path.join(__dirname, "../../../public/sw.js"), "utf8");
const CALL = "7e5e14ec-0c93-4a06-ad27-b1e97e36894c";
const TALK = "b4fa5931-663b-4fea-9cfa-afa9b2561c8b";

type Shown = { title: string; tag: string; data: { to: string; over?: boolean }; silent?: boolean };
type Handler = (e: unknown) => void;
let shown: Map<string, Shown>;
let handlers: Record<string, Handler>;
let windows: { url: string; focused: boolean; focus: () => void }[];
let opened: string[];

beforeEach(() => {
  shown = new Map();
  handlers = {};
  windows = [];
  opened = [];
  const self = {
    addEventListener: (name: string, h: Handler) => (handlers[name] = h),
    skipWaiting: () => undefined,
    registration: {
      showNotification: async (title: string, o: Omit<Shown, "title">) =>
        void shown.set(o.tag, { title, ...o }),
      getNotifications: async ({ tag }: { tag: string }) =>
        [...shown.values()].filter((n) => n.tag === tag),
    },
    clients: {
      matchAll: async () => windows,
      openWindow: async (to: string) => void opened.push(to),
    },
  };
  runInNewContext(code, { self, URL });
});

async function fire(name: string, event: object) {
  let work: Promise<unknown> | undefined;
  handlers[name]!({ ...event, waitUntil: (p: Promise<unknown>) => (work = p) });
  await work;
}
const push = (m: unknown) => fire("push", { data: { json: () => m } });
const press = (n: Shown) =>
  fire("notificationclick", { notification: { ...n, close: () => shown.delete(n.tag) } });
const only = () => [...shown.values()][0]!;

describe("the call alert on the device", () => {
  it("says who is calling, then that the call was missed, in one place", async () => {
    await push({ t: "ring", call: CALL, name: "Grace Adeyemi" });
    expect(only().title).toBe("Grace Adeyemi is calling");
    await push({ t: "missed", call: CALL, name: "Grace Adeyemi", talk: TALK });
    expect(shown.size).toBe(1);
    expect(only()).toMatchObject({ title: "You missed a call from Grace Adeyemi", silent: true });
    // Word of the ringing that was held up on the way does not start it again.
    await push({ t: "ring", call: CALL, name: "Grace Adeyemi" });
    expect(only().title).toBe("You missed a call from Grace Adeyemi");
    await press(only());
    expect(opened).toEqual([`/messages/${TALK}`]);
    expect(shown.size).toBe(0);
  });
  it("opens Connect, or goes to where it is open without moving it", async () => {
    await push({ t: "ring", call: CALL, name: "Grace" });
    await press(only());
    expect(opened).toEqual(["/home"]);
    const w = {
      url: "https://connect.example/calendar",
      focused: false,
      focus() {
        this.focused = true;
      },
    };
    windows = [{ ...w, url: "https://connect.example/features" }, w];
    await push({ t: "ring", call: CALL, name: "Grace" });
    await press(only());
    expect(w.focused).toBe(true);
    expect(opened).toHaveLength(1);
  });
  it("never opens an address that came with a message", async () => {
    await push({ t: "missed", call: CALL, name: "G", talk: "//evil.example" });
    await press(only());
    expect(opened).toEqual(["/messages"]);
    await push({ t: "ring", call: "x", name: "G" });
    await push("nonsense");
    expect(shown.size).toBe(0);
  });
});
