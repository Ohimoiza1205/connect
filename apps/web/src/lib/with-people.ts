/** "Maya Chen", "Maya and Leo", "Maya, Leo and 3 others": people in a few words. */
export function withPeople(names: string[], count = names.length): string {
  if (names.length === 0 || count === 0) return "";
  if (count === 1) return names[0]!;
  const short = names.map((n) => (n.includes("@") ? n : (n.trim().split(/\s+/)[0] ?? n)));
  if (count === 2 && short.length >= 2) return `${short[0]} and ${short[1]}`;
  if (count === 3 && short.length >= 3) return `${short[0]}, ${short[1]} and ${short[2]}`;
  const shown = short.slice(0, 2);
  const rest = count - shown.length;
  return `${shown.join(", ")} and ${rest} ${rest === 1 ? "other" : "others"}`;
}

/** "December 27", "December 27 and January 3": all of them, unlike people. */
export const listed = (words: string[]) =>
  words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
