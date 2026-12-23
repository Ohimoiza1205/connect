import "server-only";
import { db } from "../db";
import { isAway, saidToHost } from "./absence";

export type Face = { id: string; name: string };
export type Faces = {
  /** The first few, in the order they were asked. */
  shown: Face[];
  /** How many there are in all. */
  count: number;
  /** What the host may call each person they asked, by invitation. */
  names: Map<string, string>;
  /** Who said they cannot come on the date that was asked about. */
  away: string[];
};

export const FACES_SHOWN = 4;

/**
 * Who a planned meeting is with, for lists. The host sees who they asked: an address becomes a
 * name only once that person came, because before that it would tell who has an account. Anyone
 * else sees the host, and how many more were asked is not theirs to know from a list.
 */
export async function facesFor(
  me: { id: string },
  meetings: { id: string; hostId: string; hostName: string; day?: string; start?: Date }[],
  most = FACES_SHOWN,
): Promise<Map<string, Faces>> {
  const mine = meetings.filter((m) => m.hostId === me.id).map((m) => m.id);
  const invites = await db().meetingInvite.findMany({
    where: { meetingId: { in: mine } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 5000,
    select: {
      id: true,
      meetingId: true,
      userId: true,
      email: true,
      byName: true,
      absences: true,
    },
  });
  const accounts = [...new Set(invites.flatMap((i) => i.userId ?? []))];
  const [users, came, said] = await Promise.all([
    db().user.findMany({ where: { id: { in: accounts } }, select: { id: true, name: true } }),
    db().meetingVisit.findMany({
      where: { meetingId: { in: mine }, userId: { in: accounts } },
      distinct: ["meetingId", "userId"],
      select: { meetingId: true, userId: true },
    }),
    saidToHost(me.id, invites),
  ]);
  const dates = new Map(meetings.map((m) => [m.id, m]));
  const names = new Map(users.map((u) => [u.id, u.name]));
  const there = new Set(came.map((c) => `${c.meetingId} ${c.userId}`));
  const out = new Map<string, Faces>();
  for (const m of meetings) {
    out.set(
      m.id,
      m.hostId === me.id
        ? { shown: [], count: 0, names: new Map(), away: [] }
        : {
            shown: [{ id: m.hostId, name: m.hostName }],
            count: 1,
            names: new Map(),
            away: [],
          },
    );
  }
  for (const i of invites) {
    const faces = out.get(i.meetingId)!;
    faces.count++;
    const known =
      i.userId && (i.byName || there.has(`${i.meetingId} ${i.userId}`))
        ? names.get(i.userId)
        : undefined;
    const face = known
      ? { id: i.userId!, name: known }
      : { id: i.byName ? i.meetingId : i.email, name: i.byName ? "Someone" : i.email };
    faces.names.set(i.id, face.name);
    const { day, start } = dates.get(i.meetingId)!;
    if (start && isAway(said.get(i.id), { day: day ?? "", start })) faces.away.push(face.name);
    if (faces.shown.length < most) faces.shown.push(face);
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
