import "server-only";
import { db } from "../db";

export type Face = { id: string; name: string };
export type Faces = {
  /** The first few, in the order they were asked. */
  shown: Face[];
  /** How many there are in all. */
  count: number;
};

export const FACES_SHOWN = 4;

/**
 * Who a planned meeting is with, for lists. The host sees who they asked: an address becomes a
 * name only once that person came, because before that it would tell who has an account. Anyone
 * else sees the host, and how many more were asked is not theirs to know from a list.
 */
export async function facesFor(
  me: { id: string },
  meetings: { id: string; hostId: string; hostName: string }[],
  most = FACES_SHOWN,
): Promise<Map<string, Faces>> {
  const mine = meetings.filter((m) => m.hostId === me.id).map((m) => m.id);
  const invites = await db().meetingInvite.findMany({
    where: { meetingId: { in: mine } },
    orderBy: { createdAt: "asc" },
    take: 5000,
    select: { meetingId: true, userId: true, email: true, byName: true },
  });
  const accounts = [...new Set(invites.flatMap((i) => i.userId ?? []))];
  const [users, came] = await Promise.all([
    db().user.findMany({ where: { id: { in: accounts } }, select: { id: true, name: true } }),
    db().meetingVisit.findMany({
      where: { meetingId: { in: mine }, userId: { in: accounts } },
      distinct: ["meetingId", "userId"],
      select: { meetingId: true, userId: true },
    }),
  ]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  const there = new Set(came.map((c) => `${c.meetingId} ${c.userId}`));
  const out = new Map<string, Faces>();
  for (const m of meetings) {
    out.set(
      m.id,
      m.hostId === me.id
        ? { shown: [], count: 0 }
        : { shown: [{ id: m.hostId, name: m.hostName }], count: 1 },
    );
  }
  for (const i of invites) {
    const faces = out.get(i.meetingId)!;
    faces.count++;
    if (faces.shown.length >= most) continue;
    const known =
      i.userId && (i.byName || there.has(`${i.meetingId} ${i.userId}`))
        ? names.get(i.userId)
        : undefined;
    faces.shown.push(
      known
        ? { id: i.userId!, name: known }
        : { id: i.byName ? i.meetingId : i.email, name: i.byName ? "Someone" : i.email },
    );
  }
  return out;
}

/** Who came on a day, by meeting and day. Only for the host: they saw everyone come in. */
export async function cameTo(
  hostId: string,
  days: { meetingId: string; day: string | null }[],
): Promise<Map<string, Face[]>> {
  const rows = await db().meetingVisit.findMany({
    where: {
      meetingId: { in: [...new Set(days.map((d) => d.meetingId))] },
      meeting: { hostId },
      userId: { not: hostId },
    },
    take: 5000,
    select: { meetingId: true, day: true, user: { select: { id: true, name: true } } },
  });
  const out = new Map<string, Face[]>();
  for (const d of days) {
    const seen = new Map<string, Face>();
    for (const r of rows)
      if (r.meetingId === d.meetingId && (!d.day || r.day === d.day)) seen.set(r.user.id, r.user);
    out.set(`${d.meetingId} ${d.day ?? ""}`, [...seen.values()]);
  }
  return out;
}
