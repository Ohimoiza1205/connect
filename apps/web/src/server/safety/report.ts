import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { normaliseEmail } from "../crypto";
import { pairKey } from "../messages/rules";

/** How far back someone can still be found by the person who met them. */
const LOOK_BACK_DAYS = 90;
const MAX_LISTED = 1000;
/** Messages sent along with a report, and how much text that may be. */
export const REPORTED_MESSAGES = 30;
const MAX_EXCERPT = 16_000;

/** Someone this person really met. `key`: "u:" and an account, or "g:" and a guest's place. */
export type Met = { key: string; name: string; where: string };

/**
 * Everyone this person met on Connect lately and where, to block or report (D-063). Names they have
 * seen anyway; never an address or an age, and never someone who only waited in the lobby.
 */
export async function peopleMet(me: { id: string; email: string }): Promise<Met[]> {
  const prisma = db();
  const since = new Date(Date.now() - LOOK_BACK_DAYS * 86_400_000);
  const PERSON = { select: { id: true, name: true } } as const;
  const myClasses = { members: { some: { userId: me.id, state: "active" } } } as const;
  const inside = { in: ["admitted", "ended", "removed"] };
  const [talks, calls, members, posts, comments, places, invites, mine, theirs, classInvites] =
    await Promise.all([
      prisma.conversationMember.findMany({
        where: { userId: { not: me.id }, conversation: { members: { some: { userId: me.id } } } },
        select: { user: PERSON },
        take: MAX_LISTED,
      }),
      prisma.directCall.findMany({
        where: {
          createdAt: { gte: since },
          OR: [{ callerId: me.id }, { calleeId: me.id }],
        },
        select: { caller: PERSON, callee: PERSON },
        take: MAX_LISTED,
      }),
      prisma.classMember.findMany({
        where: { state: "active", classroom: myClasses },
        select: { user: PERSON, classroom: { select: { name: true } } },
        take: MAX_LISTED,
      }),
      // Also people who left the class or were removed from it: what they wrote is still there.
      prisma.classPost.findMany({
        where: { createdAt: { gte: since }, classroom: myClasses },
        select: { author: PERSON, classroom: { select: { name: true } } },
        distinct: ["authorId", "classId"],
        take: MAX_LISTED,
      }),
      prisma.classComment.findMany({
        where: { createdAt: { gte: since }, post: { classroom: myClasses } },
        select: { author: PERSON, post: { select: { classroom: { select: { name: true } } } } },
        distinct: ["authorId", "postId"],
        take: MAX_LISTED,
      }),
      prisma.meetingAttendee.findMany({
        where: {
          state: inside,
          updatedAt: { gte: since },
          meeting: {
            kind: { not: "call" },
            attendees: { some: { userId: me.id, state: inside } },
          },
        },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          userId: true,
          displayName: true,
          meeting: { select: { title: true } },
        },
        take: MAX_LISTED,
      }),
      prisma.meetingInvite.findMany({
        where: { userId: me.id, createdAt: { gte: since } },
        select: { meeting: { select: { title: true, host: PERSON } } },
        take: MAX_LISTED,
      }),
      prisma.boardMember.findMany({
        where: { board: { ownerId: me.id } },
        select: { user: PERSON, board: { select: { title: true } } },
        take: MAX_LISTED,
      }),
      prisma.boardMember.findMany({
        where: { userId: me.id },
        select: { board: { select: { title: true, owner: PERSON } } },
        take: MAX_LISTED,
      }),
      prisma.classInvite.findMany({
        where: { email: normaliseEmail(me.email) },
        select: { invitedById: true, classroom: { select: { name: true } } },
        take: 50,
      }),
    ]);
  // These two hold only an id: whoever erased their account since is not in the answer.
  const ids = [...classInvites.map((i) => i.invitedById), ...places.map((p) => p.userId)];
  const users = new Map(
    (
      await prisma.user.findMany({
        where: { id: { in: ids.filter((x): x is string => Boolean(x)) } },
        select: { id: true, name: true },
      })
    ).map((u) => [u.id, u]),
  );

  const met = new Map<string, Met>();
  const add = (user: { id: string; name: string } | null | undefined, where: string) => {
    if (!user || user.id === me.id) return;
    const key = `u:${user.id}`;
    if (!met.has(key)) met.set(key, { key, name: user.name, where });
  };
  // Where they met closest comes first and stays.
  for (const m of members) add(m.user, `Class: ${m.classroom.name}`);
  for (const p of posts) add(p.author, `Class: ${p.classroom.name}`);
  for (const c of comments) add(c.author, `Class: ${c.post.classroom.name}`);
  for (const p of places) {
    if (p.userId) add(users.get(p.userId), `Meeting: ${p.meeting.title}`);
    else {
      met.set(`g:${p.id}`, {
        key: `g:${p.id}`,
        name: `${p.displayName} (guest)`,
        where: `Meeting: ${p.meeting.title}`,
      });
    }
  }
  for (const t of talks) add(t.user, "Messages");
  for (const c of calls) {
    add(c.caller, "A call");
    add(c.callee, "A call");
  }
  for (const i of invites) add(i.meeting.host, `Invitation: ${i.meeting.title}`);
  for (const i of classInvites) add(users.get(i.invitedById), `Invitation: ${i.classroom.name}`);
  for (const b of mine) add(b.user, `Whiteboard: ${b.board.title}`);
  for (const b of theirs) add(b.board.owner, `Whiteboard: ${b.board.title}`);
  return [...met.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The other person's last messages. A deleted one shows as deleted: its text is gone (D-063). */
async function messagesFrom(authorId: string, readerId: string): Promise<string | null> {
  const recent = await db().directMessage.findMany({
    where: { authorId, conversation: { pairKey: pairKey(authorId, readerId) } },
    orderBy: { createdAt: "desc" },
    take: REPORTED_MESSAGES,
    select: { body: true, createdAt: true, deletedAt: true },
  });
  const when = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  // Newest first while counting, so that a long history never pushes out what was said last.
  const lines: string[] = [];
  let size = 0;
  for (const m of recent) {
    const text = m.deletedAt
      ? `(deleted by the sender, ${when(m.deletedAt)})`
      : (m.body ?? "(a file)");
    const line = `[${when(m.createdAt)}] ${text}`;
    if (size + line.length > MAX_EXCERPT) break;
    size += line.length + 1;
    lines.unshift(line);
  }
  return lines.join("\n") || null;
}

export type ReportTarget =
  | { userId: string }
  | { guest: string }
  | /** Typed, so nobody has checked it. */ { typed: string };

/** A report to staff (COM-05). Messages are added only when the reporter chooses. */
export async function fileReport(input: {
  reporter: { userId: string } | { guest: string };
  target: ReportTarget;
  place: string | null;
  reason: string;
  details: string | null;
  includeMessages: boolean;
}) {
  const reporterId = "userId" in input.reporter ? input.reporter.userId : null;
  const targetId = "userId" in input.target ? input.target.userId : null;
  await db().userReport.create({
    data: {
      id: randomUUID(),
      reporterId,
      reporterGuest: "guest" in input.reporter ? input.reporter.guest : null,
      targetId,
      targetGuest:
        "guest" in input.target
          ? input.target.guest
          : "typed" in input.target
            ? input.target.typed
            : null,
      place: input.place?.slice(0, 200) ?? null,
      reason: input.reason,
      details: input.details,
      excerpt:
        input.includeMessages && reporterId && targetId
          ? await messagesFrom(targetId, reporterId)
          : null,
    },
  });
}
