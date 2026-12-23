import "server-only";
import { mediaEnv, serverEnv } from "@/lib/env";
import { roomService } from "../calls/media";
import { db } from "../db";

/** What LiveKit Cloud's free plan gives each month (docs/HOSTING_PLAN.md). */
const FREE_MINUTES = 5000;

/** The month's limit: set by hand, or the free plan's on LiveKit Cloud. Null on our own server. */
function limit(): number | null {
  const set = serverEnv().LIVEKIT_MONTHLY_MINUTES;
  if (set) return set;
  const media = mediaEnv();
  return media && new URL(media.url).hostname.endsWith(".livekit.cloud") ? FREE_MINUTES : null;
}

/**
 * Runs every minute: everyone who is in a call now used one more minute. One total a day for all of
 * Connect, never whose minutes they were. A little less exact than LiveKit's own count.
 */
export async function countCallMinute(now = new Date()): Promise<number> {
  const rooms = await roomService()?.listRooms();
  const people = rooms?.reduce((n, r) => n + r.numParticipants, 0) ?? 0;
  if (people === 0) return 0;
  const day = new Date(now.toISOString().slice(0, 10));
  await db().callMinutes.upsert({
    where: { day },
    create: { day, minutes: people },
    update: { minutes: { increment: people } },
  });
  return people;
}

export async function callMinutes(now = new Date()) {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const sum = await db().callMinutes.aggregate({
    where: { day: { gte: from } },
    _sum: { minutes: true },
  });
  return { used: sum._sum.minutes ?? 0, limit: limit() };
}
