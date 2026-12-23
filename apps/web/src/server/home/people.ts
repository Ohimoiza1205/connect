import "server-only";
import { db } from "../db";
import { mayContact } from "../messages/rules";

export type Person = { id: string; name: string };

/** How many people a picker offers. */
export const PEOPLE_TO_PICK = 500;

/**
 * People this person already knows and may reach now, most recent first: conversations, then
 * calls and planned meetings, then classmates. Never a directory: strangers and email addresses
 * do not appear, and blocks and the rules for under-18s apply exactly as they do when calling
 * (COM-05). A meeting counts between its host and someone the host asked by name or address who
 * then came. Sharing a link with a crowd makes nobody known to anybody.
 */
export async function peopleFor(
  me: { id: string; isMinor?: boolean | null },
  take = 6,
): Promise<Person[]> {
  const prisma = db();
  const [conversations, calls, asked, wasAsked, memberships] = await Promise.all([
    prisma.conversation.findMany({
      where: { members: { some: { userId: me.id } }, messages: { some: {} } },
      orderBy: { lastMessageAt: "desc" },
      take: 30,
      select: { lastMessageAt: true, members: { select: { userId: true } } },
    }),
    prisma.directCall.findMany({
      where: { OR: [{ callerId: me.id }, { calleeId: me.id }] },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { createdAt: true, callerId: true, calleeId: true },
    }),
    prisma.meetingInvite.findMany({
      where: { userId: { not: null }, meeting: { hostId: me.id, visits: { some: {} } } },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { userId: true, meetingId: true },
    }),
    prisma.meetingInvite.findMany({
      where: { userId: me.id, meeting: { visits: { some: { userId: me.id } } } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { meetingId: true, meeting: { select: { hostId: true } } },
    }),
    prisma.classMember.findMany({
      where: { userId: me.id, state: "active", classroom: { archivedAt: null } },
      select: { classId: true },
      take: 100,
    }),
  ]);

  const last = new Map<string, number>();
  const saw = (id: string | undefined, at: Date) => {
    if (id && id !== me.id) last.set(id, Math.max(last.get(id) ?? 0, at.getTime()));
  };
  for (const c of conversations) {
    saw(c.members.find((m) => m.userId !== me.id)?.userId, c.lastMessageAt);
  }
  for (const c of calls) saw(c.callerId === me.id ? c.calleeId : c.callerId, c.createdAt);

  const pairs = new Map<string, string[]>();
  const pair = (meetingId: string, came: string, other: string) => {
    const key = `${meetingId} ${came}`;
    pairs.set(key, [...(pairs.get(key) ?? []), other]);
  };
  for (const i of asked) pair(i.meetingId, i.userId!, i.userId!);
  for (const i of wasAsked) pair(i.meetingId, me.id, i.meeting.hostId);
  const visits = pairs.size
    ? await prisma.meetingVisit.findMany({
        where: {
          meetingId: { in: [...asked, ...wasAsked].map((i) => i.meetingId) },
          userId: { in: [me.id, ...asked.map((i) => i.userId!)] },
        },
        take: 1000,
        orderBy: { day: "desc" },
      })
    : [];
  for (const v of visits)
    for (const other of pairs.get(`${v.meetingId} ${v.userId}`) ?? [])
      saw(other, new Date(`${v.day}T00:00:00Z`));

  const classIds = memberships.map((m) => m.classId);
  const [recent, classmates] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: [...last.keys()] } },
      select: { ...facts(me.id), classMemberships: sharedWith(me.id) },
    }),
    last.size >= take || classIds.length === 0
      ? []
      : prisma.user.findMany({
          where: {
            id: { notIn: [me.id, ...last.keys()] },
            classMemberships: { some: { classId: { in: classIds }, state: "active" } },
          },
          select: { ...facts(me.id), classMemberships: sharedWith(me.id) },
          orderBy: { name: "asc" },
          take,
        }),
  ]);
  recent.sort((a, b) => last.get(b.id)! - last.get(a.id)!);
  return [...recent, ...classmates]
    .filter(
      (p) =>
        mayContact({
          self: false,
          otherActive: p.status === "active" && !p.deletionRequestedAt,
          blockedEitherWay: p.blocking.length > 0 || p.blockedBy.length > 0,
          shareClass: p.classMemberships.length > 0,
          bothAdults: !me.isMinor && !p.isMinor,
        }).ok,
    )
    .slice(0, take)
    .map((p) => ({ id: p.id, name: p.name }));
}

const facts = (meId: string) => ({
  id: true,
  name: true,
  status: true,
  isMinor: true,
  deletionRequestedAt: true,
  blocking: { where: { blockedId: meId }, select: { blockerId: true } },
  blockedBy: { where: { blockerId: meId }, select: { blockerId: true } },
});

/** One active membership in a class both people are active in, if there is any. */
const sharedWith = (meId: string) => ({
  where: {
    state: "active",
    classroom: { archivedAt: null, members: { some: { userId: meId, state: "active" } } },
  },
  select: { id: true },
  take: 1,
});
