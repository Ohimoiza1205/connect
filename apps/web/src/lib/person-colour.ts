/** Six quiet colour pairs (globals.css, --pair-*). The same id always gets the same pair. */
export const PAIRS = 6;

export function pairFor(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % PAIRS;
}

/** "Grace Adeyemi" becomes "GA", "Grace" becomes "G". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = [...(words[0] ?? "?")][0] ?? "?";
  const last = words.length > 1 ? ([...(words.at(-1) ?? "")][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** "Algebra II" becomes "Alg". Initials would make it "AI", and "Physics 101" a "P1". */
export function classLetters(name: string): string {
  const letters = [...(name.trim().split(/\s+/)[0] ?? "")].filter((c) => /[\p{L}\p{N}]/u.test(c));
  return (letters[0] ?? "?").toUpperCase() + letters.slice(1, 3).join("").toLowerCase();
}
