/** What a search finds. Only what the page needs to show and open it. */
export type Hit = {
  kind: "person" | "meeting" | "note" | "class" | "assignment" | "material" | "board" | "message";
  id: string;
  title: string;
  detail: string;
  /** Empty for a person: choosing one opens the conversation with them. */
  href: string;
};

export const MIN_QUERY = 2;
export const MAX_QUERY = 60;
export const PER_GROUP = 5;

/** The words of a search in the form they are compared in, or null when it is too short. */
export function cleanQuery(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const q = input.replace(/\s+/g, " ").trim();
  return q.length >= MIN_QUERY && q.length <= MAX_QUERY ? q : null;
}

/** 0: starts with the words. 1: a word in it does. 2: only somewhere inside. */
export function closeness(title: string, q: string): number {
  const t = title.toLowerCase();
  const s = q.toLowerCase();
  if (t.startsWith(s)) return 0;
  return t.split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(s)) || t.includes(` ${s}`) ? 1 : 2;
}

/** Closest first; equally close ones keep the order they came in, which is newest first. */
export function best<T extends { title: string }>(rows: T[], q: string, take = PER_GROUP): T[] {
  return rows
    .map((row, i) => ({ row, i, c: closeness(row.title, q) }))
    .sort((a, b) => a.c - b.c || a.i - b.i)
    .slice(0, take)
    .map((x) => x.row);
}

/** The part of a message around the words that were found. */
export function snippet(body: string, q: string, room = 80): string {
  const text = body.replace(/\s+/g, " ").trim();
  const at = text.toLowerCase().indexOf(q.toLowerCase());
  if (text.length <= room || at < 0) return text.slice(0, room);
  const from = Math.max(0, Math.min(at - 20, text.length - room));
  return `${from > 0 ? "..." : ""}${text.slice(from, from + room).trim()}${from + room < text.length ? "..." : ""}`;
}
