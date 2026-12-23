import "server-only";
import { listBoards } from "../boards/service";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { PEOPLE_TO_PICK, peopleFor } from "../home/people";
import { describeWhen } from "../meetings/format";
import type { Recurrence } from "../meetings/time";
import { best, snippet, type Hit } from "./rank";

/** Rows read before the closest are picked. */
const READ = 40;

/**
 * Finds a person's own things by name: people they may reach, their meetings, classes, classwork,
 * whiteboards and conversations. Every part asks the same question the page itself asks, so
 * nothing shows here that could not be opened. The words are never logged or kept.
 */
export async function searchFor(
  me: { id: string; email: string; isMinor?: boolean | null; timeZone?: string | null },
  q: string,
  /** The name in it, when more was written than a name. */
  person = q,
): Promise<Hit[]> {
  const prisma = db();
  const has = { contains: escapeLike(q), mode: "insensitive" as const };
  const member = { some: { userId: me.id, state: "active" } };
  const [people, meetings, classes, assignments, materials, boards, messages] = await Promise.all([
    peopleFor(me, PEOPLE_TO_PICK),
    prisma.meeting.findMany({
      where: {
        title: has,
        kind: { in: ["scheduled", "instant"] },
        status: { not: "cancelled" },
        // The same people as isKeptOut.
        attendees: {
          none: {
            userId: me.id,
            OR: [
              { state: { in: ["removed", "denied"] } },
              { askFirst: true, state: { not: "admitted" } },
            ],
          },
        },
        OR: [
          { hostId: me.id },
          {
            invites: { some: { OR: [{ userId: me.id }, { email: normaliseEmail(me.email) }] } },
            host: { blockedBy: { none: { blockerId: me.id } } },
          },
          { classroom: { members: member } },
          {
            classroom: { is: null },
            visits: { some: { userId: me.id } },
            host: { blockedBy: { none: { blockerId: me.id } } },
          },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: READ,
      select: {
        id: true,
        title: true,
        startsAt: true,
        createdAt: true,
        durationMin: true,
        timeZone: true,
        recurrence: true,
      },
    }),
    prisma.classroom.findMany({
      where: { name: has, members: member },
      orderBy: { updatedAt: "desc" },
      take: READ,
      select: { id: true, name: true, section: true, archivedAt: true },
    }),
    prisma.assignment.findMany({
      where: {
        title: has,
        OR: [
          { publishedAt: { not: null }, classroom: { members: member } },
          {
            classroom: {
              members: { some: { userId: me.id, state: "active", role: { not: "student" } } },
            },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: READ,
      select: { id: true, title: true, classId: true, classroom: { select: { name: true } } },
    }),
    prisma.classMaterial.findMany({
      where: { title: has, classroom: { members: member } },
      orderBy: { createdAt: "desc" },
      take: READ,
      select: { id: true, title: true, classId: true, classroom: { select: { name: true } } },
    }),
    listBoards(me.id),
    prisma.directMessage.findMany({
      where: {
        body: has,
        deletedAt: null,
        conversation: {
          members: { some: { userId: me.id } },
          // Not the words of someone they blocked, or who blocked them.
          NOT: {
            members: {
              some: {
                user: {
                  OR: [
                    { blocking: { some: { blockedId: me.id } } },
                    { blockedBy: { some: { blockerId: me.id } } },
                  ],
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        body: true,
        conversationId: true,
        author: { select: { id: true, name: true } },
        conversation: {
          select: {
            members: {
              where: { userId: { not: me.id } },
              select: { user: { select: { name: true } } },
            },
          },
        },
      },
    }),
  ]);
  const named = <T extends { title: string }>(rows: T[], words = q) =>
    best(
      rows.filter((r) => r.title.toLowerCase().includes(words.toLowerCase())),
      words,
    );
  return [
    ...named(
      people.map((p) => ({ id: p.id, title: p.name })),
      person,
    ).map((p): Hit => ({
      kind: "person",
      id: p.id,
      title: p.title,
      detail: "",
      href: "",
    })),
    ...best(
      classes.map((c) => ({ ...c, title: c.name })),
      q,
    ).map((c): Hit => ({
      kind: "class",
      id: c.id,
      title: c.title,
      detail: c.archivedAt ? "Archived class" : (c.section ?? "Class"),
      href: `/classes/${c.id}`,
    })),
    ...best(meetings, q).map((m): Hit => ({
      kind: "meeting",
      id: m.id,
      title: m.title,
      detail: describeWhen(
        m.startsAt ?? m.createdAt,
        m.durationMin,
        me.timeZone ?? m.timeZone,
        m.recurrence as Recurrence,
      ),
      href: `/meetings/${m.id}`,
    })),
    ...best(assignments, q).map((a): Hit => ({
      kind: "assignment",
      id: a.id,
      title: a.title,
      detail: `Assignment in ${a.classroom.name}`,
      href: `/classes/${a.classId}/assignments/${a.id}`,
    })),
    ...best(materials, q).map((m): Hit => ({
      kind: "material",
      id: m.id,
      title: m.title,
      detail: `In ${m.classroom.name}`,
      href: `/classes/${m.classId}/classwork`,
    })),
    ...named(boards).map((b): Hit => ({
      kind: "board",
      id: b.id,
      title: b.title,
      detail: b.role === "owner" ? "Whiteboard" : `Whiteboard by ${b.ownerName}`,
      href: `/boards/${b.id}`,
    })),
    ...messages.map((m): Hit => ({
      kind: "message",
      id: m.id,
      title: m.conversation.members[0]?.user.name ?? "Conversation",
      detail: `${m.author.id === me.id ? "You: " : ""}${snippet(m.body ?? "", q)}`,
      href: `/messages/${m.conversationId}`,
    })),
  ];
}

/** So "50%" looks for a percent sign, not for anything that starts with 50. */
const escapeLike = (q: string) => q.replace(/[\\%_]/g, "\\$&");
