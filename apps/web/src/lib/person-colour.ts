/** Eight quiet colour pairs (globals.css, --pair-*). The same id always gets the same pair.
 * None of them is the blue of buttons and links. */
export const PAIRS = 8;

const hash = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const pairFor = (id: string): number => hash(id) % PAIRS;

/** The same colors, deep enough for white words on them in light and dark: the top of a class. */
const DEEP = [
  "#76306a",
  "#17603c",
  "#8a4500",
  "#8f2440",
  "#4f3391",
  "#0f5560",
  "#4d5110",
  "#34445c",
] as const;
export const deepFor = (id: string): string => DEEP[pairFor(id)] ?? DEEP[7];

/** Half of all people have their pair the other way round, so 16 of them can be told apart. */
export const isDeep = (id: string): boolean => (hash(id) >>> 9) % 2 === 1;

/** "Grace Adeyemi" becomes "GA", "Grace" becomes "G". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = [...(words[0] ?? "?")][0] ?? "?";
  const last = words.length > 1 ? ([...(words.at(-1) ?? "")][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** "Algebra II" becomes "Alg". Initials would make it "AI", and "Physics 101" a "P1". */
export function classLetters(name: string): string {
  const words = name.trim().split(/\s+/);
  // "Year 10 Maths" is 10M: three classes that all say "Yea" cannot be told apart.
  const level = /^(year|grade|class|form|set|period|block|room|level|jss|sss|primary)$/i.test(
    words[0] ?? "",
  )
    ? /^\d{1,2}(?=\D?$)/.exec(words[1] ?? "")?.[0]
    : undefined;
  if (level) {
    const subject = words.slice(2).join("").match(/\p{L}/u)?.[0];
    return subject ? level + subject.toUpperCase() : words[0]![0]!.toUpperCase() + level;
  }
  const letters = [...(words[0] ?? "")].filter((c) => /[\p{L}\p{N}]/u.test(c));
  return (letters[0] ?? "?").toUpperCase() + letters.slice(1, 3).join("").toLowerCase();
}
