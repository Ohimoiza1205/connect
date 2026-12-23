import "server-only";
import { db } from "../db";
import { mayContact } from "../messages/rules";

export type Person = { id: string; name: string };

/** How many people a picker offers. */
export const PEOPLE_TO_PICK = 500;

/**
 * People this person already knows and may reach now, most recent first: conversations, then
 * calls, then classmates. Never a directory: strangers and email addresses do not appear, and
 * blocks and the rules for under-18s apply exactly as they do when calling (COM-05).
 */
export async function peopleFor(
  me: { id: string; isMinor?: boolean | null },
  take = 6,
): Promise<Person[]> {
  const prisma = db();
  const [conversations, calls, memberships] = await Promise.all([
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
