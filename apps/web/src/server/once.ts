import { createHash, randomUUID } from "node:crypto";

/**
 * The id for something new that a form asks for. A form that got no answer is sent again with the
 * same mark, and then this is the same id, so nothing is made twice. Other words are always
 * something else, and a mark never reaches what another person made.
 */
export function onceId(kind: string, userId: string, mark: unknown, words: string): string {
  if (typeof mark !== "string" || !/^[0-9a-f-]{36}$/.test(mark)) return randomUUID();
  const h = createHash("sha256")
    .update(JSON.stringify([kind, userId, mark, words]))
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Whether the database refused because that id was used already. */
export const isTaken = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";
