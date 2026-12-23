/** Words to read a code out with, over the phone. Short, common, and nothing alike among them. */
const WORDS: Record<string, string> = {
  a: "apple",
  b: "boat",
  c: "coffee",
  d: "dog",
  e: "elephant",
  f: "fish",
  g: "garden",
  h: "house",
  i: "island",
  j: "jacket",
  k: "kitchen",
  m: "mother",
  n: "nurse",
  o: "orange",
  p: "paper",
  q: "queen",
  r: "river",
  s: "sun",
  t: "table",
  u: "umbrella",
  v: "violin",
  w: "water",
  x: "x-ray",
  y: "yellow",
  z: "zebra",
};

/** "auq-xkdm-anv" as its groups of letters, each with its word. */
export function spelled(code: string): { letter: string; word: string }[][] {
  return code
    .split("-")
    .map((g) => [...g].map((c) => ({ letter: c.toUpperCase(), word: WORDS[c] ?? c })));
}
