import "server-only";
import { listBoards } from "../boards/service";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { PEOPLE_TO_PICK, peopleFor } from "../home/people";
import type { Prisma } from "@/generated/prisma/client";
import { describeDay, describeWhen } from "../meetings/format";
import { notebookAccess } from "../meetings/notebook";
import { mayReadDay } from "../meetings/notebook-rules";
import { nextOf, type Series } from "../meetings/series";
import type { Recurrence } from "../meetings/time";
import { PER_GROUP, best, snippet, type Hit } from "./rank";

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
  /** Meetings they host, were asked to, belong to through a class or were in. */
  const mine = {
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
  };
  const [people, meetings, written, classes, assignments, materials, boards, messages] =
    await Promise.all([
      peopleFor(me, PEOPLE_TO_PICK),
      prisma.meeting.findMany({
        where: {
          title: has,
          ...mine,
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
          changes: true,
        },
      }),
      writtenIn(me, mine, has, q),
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
      detail: whenText(m, me.timeZone ?? m.timeZone),
      href: `/meetings/${m.id}`,
    })),
    ...written,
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

function whenText(m: Series & { createdAt: Date }, zone: string): string {
  const next = nextOf(m);
  return describeWhen(
    next?.start ?? m.startsAt ?? m.createdAt,
    next?.durationMin ?? m.durationMin,
    zone,
    next?.moved ? "none" : (m.recurrence as Recurrence),
    new Date(),
    false,
  );
}

/** So "50%" looks for a percent sign, not for anything that starts with 50. */
const escapeLike = (q: string) => q.replace(/[\\%_]/g, "\\$&");

/**
 * Plans, notes and to-dos of meetings. Which days of a meeting someone may read is decided by the
 * notebook itself, so a search never shows a line that the meeting's page would not.
 */
async function writtenIn(
  me: { id: string; email: string; timeZone?: string | null },
  mine: Prisma.MeetingWhereInput,
  has: { contains: string; mode: "insensitive" },
  q: string,
): Promise<Hit[]> {
  const days = await db().meetingDay.findMany({
    where: {
      meeting: mine,
      OR: [
        { plan: has },
        { notes: { some: { text: has } } },
        { todos: { some: { text: has, declinedAt: null } } },
      ],
    },
    orderBy: { day: "desc" },
    // More than are shown: someone who came once may read only one of them.
    take: 200,
    select: {
      id: true,
      day: true,
      plan: true,
      meeting: { select: { id: true, code: true, title: true } },
      notes: { where: { text: has }, take: 1, select: { text: true } },
      todos: { where: { text: has, declinedAt: null }, take: 1, select: { text: true } },
    },
  });
  const user = await db().user.findUnique({ where: { id: me.id }, select: { name: true } });
  const codes = [...new Set(days.map((d) => d.meeting.code))];
  const access = new Map(
    await Promise.all(
      codes.map(
        async (code) =>
          [code, await notebookAccess(code, { ...me, name: user?.name ?? "" })] as const,
      ),
    ),
  );
  return days
    .filter((d) => {
      const a = access.get(d.meeting.code);
      return a ? mayReadDay(a.readable, d.day) : false;
    })
    .slice(0, PER_GROUP)
    .map((d) => {
      const line =
        d.notes[0]?.text ??
        d.todos[0]?.text ??
        d.plan.split("\n").find((l) => l.toLowerCase().includes(q.toLowerCase())) ??
        d.plan;
      return {
        kind: "note" as const,
        id: d.id,
        title: snippet(line, q),
        detail: `${d.meeting.title}, ${describeDay(new Date(`${d.day}T12:00:00Z`), "UTC")}`,
        href: `/meetings/${d.meeting.id}?day=${d.day}#day-${d.day}`,
      };
    });
}
