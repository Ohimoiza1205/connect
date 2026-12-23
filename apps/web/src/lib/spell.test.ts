import { describe, expect, it } from "vitest";
import { spelled } from "./spell";

describe("reading a code out", () => {
  it("has a word that begins with each letter a code can have", () => {
    const all = spelled("abc-defg-hij").concat(spelled("kmn-opqr-stu"), spelled("vwx-yzab-cde"));
    for (const { letter, word } of all.flat()) expect(word[0]!.toUpperCase()).toBe(letter);
    expect(all.flat().every((x) => x.word.length > 2)).toBe(true);
  });
});
