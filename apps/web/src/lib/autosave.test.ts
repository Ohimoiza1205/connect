import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Autosaver, type SaveState } from "./autosave";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(results: ("saved" | "failed" | "refused")[] = [], took = 100) {
  const sent: string[] = [];
  let state: SaveState = "idle";
  const saver = new Autosaver(
    (body) =>
      new Promise((done) => {
        sent.push(JSON.parse(body) as string);
        setTimeout(() => done(results.shift() ?? "saved"), took);
      }),
    (s) => (state = s),
  );
  return { saver, sent, state: () => state };
}

test("saves once, after the person pauses", async () => {
  const t = setup();
  t.saver.change("a");
  await vi.advanceTimersByTimeAsync(500);
  t.saver.change("ab");
  await vi.advanceTimersByTimeAsync(800);
  expect(t.sent).toEqual([]);
  await vi.advanceTimersByTimeAsync(300);
  expect(t.sent).toEqual(["ab"]);
  expect(t.state()).toBe("saved");
});

test("never has two saves on the way, and ends with the newest words", async () => {
  const t = setup([], 5000);
  t.saver.change("a");
  await vi.advanceTimersByTimeAsync(1000);
  t.saver.change("ab");
  await vi.advanceTimersByTimeAsync(1000);
  expect(t.sent).toEqual(["a"]);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(t.sent).toEqual(["a", "ab"]);
  expect(t.state()).toBe("saved");
});

test("tries a failed save again, but not a refused one", async () => {
  const t = setup(["failed", "saved", "refused"]);
  t.saver.change("a");
  await vi.advanceTimersByTimeAsync(1100);
  expect(t.state()).toBe("failed");
  await vi.advanceTimersByTimeAsync(6000);
  expect(t.sent).toEqual(["a", "a"]);
  t.saver.change("b");
  await vi.advanceTimersByTimeAsync(30_000);
  expect(t.sent).toEqual(["a", "a", "b"]);
  expect(t.state()).toBe("refused");
});

test("settle lets nothing older arrive after the button's own request", async () => {
  const t = setup(["failed"], 1000);
  t.saver.change("a");
  await vi.advanceTimersByTimeAsync(1000);
  t.saver.change("ab");
  const settled = t.saver.settle();
  await vi.advanceTimersByTimeAsync(1000);
  await settled;
  await vi.advanceTimersByTimeAsync(30_000);
  expect(t.sent).toEqual(["a"]);
});

test("flush sends the last words at once and waits for them", async () => {
  const t = setup(["saved", "saved"], 1000);
  t.saver.change("a");
  t.saver.now();
  t.saver.change("ab");
  let done = false;
  void t.saver.flush().then(() => (done = true));
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).toBe(false);
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).toBe(true);
  expect(t.sent).toEqual(["a", "ab"]);
});
