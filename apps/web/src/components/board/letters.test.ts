import { expect, test } from "vitest";
import { passOnLetters } from "./letters";

/** What Safari has: fonts that each say when they are there, and a list that says nothing. */
class Fonts extends EventTarget {
  constructor(private faces: { loaded: Promise<unknown> }[]) {
    super();
  }
  [Symbol.iterator]() {
    return this.faces[Symbol.iterator]();
  }
}

test("a board hears of each font once, also where the browser does not say it", async () => {
  let arrive = () => {};
  const late = { loaded: new Promise<void>((done) => (arrive = done)) };
  const missing = { loaded: Promise.reject(new Error("no such file")) };
  const fonts = new Fonts([late, missing]);
  const told: unknown[] = [];
  fonts.addEventListener("loadingdone", (e) =>
    told.push(...(e as Event & { fontfaces: unknown[] }).fontfaces),
  );
  passOnLetters(fonts as unknown as FontFaceSet);
  passOnLetters(fonts as unknown as FontFaceSet);
  await new Promise((r) => setTimeout(r));
  expect(told).toEqual([]);
  arrive();
  await new Promise((r) => setTimeout(r));
  expect(told).toEqual([late]);
});
