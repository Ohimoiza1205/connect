import "server-only";
import { roomService } from "./media";
import { allRooms } from "./rules";

/** `ids` are places in the meeting, `since` is when the first of those people came (ms). */
export type Here = { people: number; hostSide: boolean; ids: string[]; since: number };

/** Asked by everyone in a lobby every few seconds, so one answer serves them all for a moment. */
const KEEP_MS = 5000;
const recent = new Map<string, { at: number; here: Promise<Here> }>();

/** Who is in the call right now, from the media server itself: how many, and whether a host is. */
export function whoIsHere(m: { id: string; breakoutCount: number }): Promise<Here> {
  const now = Date.now();
  // Opening breakout rooms changes where people can be, so it is another question.
  const key = `${m.id}:${m.breakoutCount}`;
  const known = recent.get(key);
  if (known && now - known.at < KEEP_MS) return known.here;
  if (recent.size > 500) {
    for (const [id, r] of recent) if (now - r.at >= KEEP_MS) recent.delete(id);
  }
  const here = ask(m);
  recent.set(key, { at: now, here });
  return here;
}

async function ask(m: { id: string; breakoutCount: number }): Promise<Here> {
  const rooms = roomService();
  if (!rooms) return { people: 0, hostSide: false, ids: [], since: 0 };
  const lists = await Promise.all(
    // A room nobody is in does not exist.
    allRooms(m.id, m.breakoutCount).map((r) => rooms.listParticipants(r).catch(() => [])),
  );
  const people = lists.flat();
  return {
    people: people.length,
    ids: people.map((p) => p.identity),
    // Those who have been there longest say when it began.
    since: Math.min(...people.map((p) => Number(p.joinedAt) * 1000)),
    hostSide: people.some((p) => p.attributes.role === "host" || p.attributes.role === "cohost"),
  };
}
