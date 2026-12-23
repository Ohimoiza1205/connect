import { beforeEach, expect, test, vi } from "vitest";
import { Draft, type DraftView } from "./draft";

type V = { text: string };
beforeEach(() => {
  vi.useFakeTimers();
  return () => vi.useRealTimers();
});

/** A small server that keeps the rule: a save must start from what is stored. */
function server(text: string) {
  const s = { text, status: 200, down: false, patches: [] as string[] };
  const stamp = () => `s:${s.text}`;
  const fetcher = (async (_url: string, init?: RequestInit) => {
    if (s.down) throw new TypeError("offline");
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (init?.method !== "PATCH") return reply({ value: { text: s.text }, stamp: stamp() });
    if (s.status !== 200) return reply({ error: "no" }, s.status);
    const b = JSON.parse(init.body as string) as V & { stamp: string };
    if (b.stamp !== stamp()) {
      return reply({ error: "stale", value: { text: s.text }, stamp: stamp() }, 409);
    }
    s.text = b.text;
    s.patches.push(b.text);
    return reply({ stamp: stamp() });
  }) as typeof fetch;
  return { s, fetcher };
}

function page(initial: string, fetcher: typeof fetch, tab: Map<string, string>) {
  let view: DraftView<V> = { value: { text: initial }, state: "idle", other: null };
  const draft = new Draft<V>({
    url: "/x",
    owner: "me",
    initial: { text: initial },
    tell: (v) => (view = v),
    fetch: fetcher,
    store: () => ({
      getItem: (k) => tab.get(k) ?? null,
      setItem: (k, v) => void tab.set(k, v),
      removeItem: (k) => void tab.delete(k),
    }),
  });
  draft.start();
  return { draft, view: () => view };
}
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

test("a page drawn long ago shows what is saved now, not its old words", async () => {
  const { s, fetcher } = server("saved words");
  const p = page("", fetcher, new Map());
  await wait(1);
  expect(p.view().value.text).toBe("saved words");
  p.draft.set({ text: "saved words!" });
  await wait(1000);
  expect(s.text).toBe("saved words!");
});

test("words that never arrived come back after a reload, and are saved", async () => {
  const { s, fetcher } = server("one");
  const tab = new Map<string, string>();
  const first = page("one", fetcher, tab);
  await wait(1);
  s.down = true;
  first.draft.set({ text: "one two" });
  await wait(1000);
  expect(first.view().state).toBe("failed");
  first.draft.stop();
  s.down = false;
  const again = page("one", fetcher, tab);
  await wait(1000);
  expect(again.view().value.text).toBe("one two");
  expect(s.text).toBe("one two");
  expect(tab.size).toBe(0);
});

test("a page that was left never writes over a newer one", async () => {
  const { s, fetcher } = server("");
  const tab = new Map<string, string>();
  const old = page("", fetcher, tab);
  await wait(1);
  s.status = 503;
  old.draft.set({ text: "old" });
  await wait(1000);
  old.draft.stop();
  await wait(1);
  s.status = 200;
  s.text = "new and longer";
  await wait(60_000);
  expect(s.text).toBe("new and longer");
});

test("two windows: the second one is asked, and either choice is kept", async () => {
  const { s, fetcher } = server("start");
  const a = page("start", fetcher, new Map());
  const b = page("start", fetcher, new Map());
  await wait(1);
  a.draft.set({ text: "from a" });
  await wait(1000);
  b.draft.set({ text: "from b" });
  await wait(1000);
  expect(s.text).toBe("from a");
  expect(b.view().other).toEqual({ text: "from a" });
  b.draft.set({ text: "from b, more" });
  await wait(2000);
  expect(s.text).toBe("from a");
  b.draft.choose("mine");
  await wait(1000);
  expect(s.text).toBe("from b, more");
  a.draft.set({ text: "a again" });
  await wait(1000);
  a.draft.choose("other");
  await wait(1000);
  expect(a.view().value.text).toBe("from b, more");
  expect(s.text).toBe("from b, more");
});

test("signed out: nothing is lost, and nothing is tried for ever", async () => {
  const { s, fetcher } = server("");
  const tab = new Map<string, string>();
  const p = page("", fetcher, tab);
  await wait(1);
  s.status = 401;
  p.draft.set({ text: "my answer" });
  await wait(30_000);
  expect(p.view().state).toBe("signed_out");
  expect(tab.size).toBe(1);
  p.draft.stop();
  s.status = 200;
  const back = page("", fetcher, tab);
  await wait(1000);
  expect(back.view().value.text).toBe("my answer");
  expect(s.text).toBe("my answer");
});

test("words typed while a button hands the earlier ones over are kept and saved", async () => {
  const { s, fetcher } = server("one");
  const p = page("one", fetcher, new Map());
  await wait(1);
  p.draft.set({ text: "two" });
  await p.draft.settle();
  const handed = p.draft.value;
  s.text = "two";
  p.draft.set({ text: "two and more" });
  p.draft.done(handed);
  await wait(1000);
  expect(p.view()).toMatchObject({ value: { text: "two and more" }, other: null });
  expect(s.text).toBe("two and more");
});
