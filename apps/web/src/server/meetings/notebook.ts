import "server-only";
import { randomUUID } from "node:crypto";
import { meetingByCode, rememberVisit, type MeetingWithInvites } from "../calls/attendees";
import { isConnected } from "../calls/live";
import { effectiveRole, isModerator, meetingIsOpen } from "../calls/rules";
import { normaliseEmail } from "../crypto";
import { isKeptOut } from "../calls/steps";
import { db } from "../db";
import { mayContact } from "../messages/rules";
import { blockBetween } from "../messages/service";
import { stampOf } from "../stamp";
import { meetingForViewer, notFromBlocked } from "./access";
import { mayReadDay, notesDay, planDay, readableDays, type Readable } from "./notebook-rules";
import { utcToZoned } from "./time";

/**
 * What people write down in a meeting (D-047): the host's plan, notes and to-dos, kept with the
 * day they belong to. Guests have no account to keep anything for, so they see none of it.
 */

export const LIMITS = { plan: 2000, note: 1000, todo: 200, notesPerDay: 300, todosPerDay: 100 };
/** Days shown at once, newest first. */
const DAYS_SHOWN = 12;

type Viewer = { id: string; name: string; email: string };

export type NotebookTodo = {
  id: string;
  text: string;
  ownerId: string;
  owner: string;
  dueOn: string | null;
  done: boolean;
  declined: boolean;
  mine: boolean;
  /** May tick it: the person doing it, or a host. */
  mayTick: boolean;
  /** Someone else gave it to me, so I can say no. */
  mayDecline: boolean;
  mayDelete: boolean;
};

export type NotebookDay = {
  day: string;
  plan: string;
  notes: { id: string; text: string; by: string; mayDelete: boolean }[];
  todos: NotebookTodo[];
};

export type NotebookData = {
  me: string;
  isMod: boolean;
  mayWrite: boolean;
  /** The day new notes go to, and the day the host is planning. */
  day: string;
  planDay: string;
  days: NotebookDay[];
  /** People a to-do can be given to, me first. */
  people: { id: string; name: string }[];
};

export type Access = {
  meeting: MeetingWithInvites;
  me: Viewer;
  isMod: boolean;
  mayWrite: boolean;
  readable: Readable;
  day: string;
  planDay: string;
};

/** What this person may do with a meeting's notes, or null when the meeting is not theirs. */
export async function notebookAccess(
  code: string,
  me: Viewer,
  now = new Date(),
): Promise<Access | null> {
  const m = await meetingByCode(code);
  if (!m || m.kind === "call") return null;
  const prisma = db();
  const email = normaliseEmail(me.email);
  const [place, visits, invite, member] = await Promise.all([
    prisma.meetingAttendee.findUnique({
      where: { meetingId_userId: { meetingId: m.id, userId: me.id } },
    }),
    prisma.meetingVisit.findMany({
      where: { meetingId: m.id, userId: me.id },
      select: { day: true },
    }),
    m.invites.some((i) => i.userId === me.id || i.email === email)
      ? prisma.meetingInvite.findFirst({
          where: { meetingId: m.id, OR: [{ userId: me.id }, { email }] },
          select: { createdAt: true },
        })
      : null,
    m.classroom?.id
      ? prisma.classMember.findFirst({
          where: { classId: m.classroom.id, userId: me.id, state: "active" },
          select: { createdAt: true },
        })
      : null,
  ]);
  const isHost = m.hostId === me.id;
  // The same line as meetingForViewer: a host's decision outlives an invitation, and a class
  // meeting belongs to the class.
  if (!isHost && isKeptOut(place)) return null;
  // A block between the host and this person closes the meeting's pages, not a call they are in.
  if (
    !isHost &&
    !m.classroom &&
    place?.state !== "admitted" &&
    (await blockBetween(m.hostId, me.id))
  )
    return null;
  const came = place?.state === "admitted" || place?.state === "ended" ? place : null;
  const mod =
    isHost ||
    isModerator(
      effectiveRole(m, { userId: me.id, role: came?.state === "admitted" ? came.role : "" }),
    );
  const since = m.classroom ? member?.createdAt : invite?.createdAt;
  const day = notesDay(m, now);
  const open = meetingIsOpen(m);
  // Knocking again does not take away what someone was already there for.
  const there = m.classroom ? [] : visits.map((v) => v.day);
  // A long call can cross into the next day while someone is still in it.
  if (
    came?.state === "admitted" &&
    open &&
    there.length > 0 &&
    !there.includes(day) &&
    now.getTime() - came.updatedAt.getTime() < 12 * 3_600_000 &&
    (await isConnected(m, came.id))
  ) {
    await rememberVisit(m, me.id);
    there.push(day);
  }
  const readable = readableDays({ isHost, memberSince: since ?? null, there }, m.timeZone);
  if (!readable) return null;
  const inCall = place?.state === "admitted" && open && mayReadDay(readable, day);
  return {
    meeting: m,
    me,
    isMod: mod,
    mayWrite: m.status !== "cancelled" && (mod || (inCall && m.chatAllowed)),
    readable,
    day,
    planDay: planDay(m, now),
  };
}

/** The days of this meeting they may read, for a query. */
const daysOf = (a: Access) => ({
  meetingId: a.meeting.id,
  day: "from" in a.readable ? { gte: a.readable.from } : { in: a.readable.only },
});

/** The newest days this person may read, and `also` an older one that they were sent to. */
export async function readNotebook(a: Access, also?: string): Promise<NotebookData> {
  const prisma = db();
  const include = {
    notes: {
      orderBy: { createdAt: "asc" },
      select: { id: true, text: true, authorId: true, author: { select: { name: true } } },
    },
    todos: { orderBy: { createdAt: "asc" }, include: { owner: { select: { name: true } } } },
  } as const;
  const days = await prisma.meetingDay.findMany({
    where: daysOf(a),
    orderBy: { day: "desc" },
    take: DAYS_SHOWN,
    include,
  });
  if (also && !days.some((d) => d.day === also) && mayReadDay(a.readable, also)) {
    const older = await prisma.meetingDay.findUnique({
      where: { meetingId_day: { meetingId: a.meeting.id, day: also } },
      include,
    });
    if (older) days.push(older);
  }
  return {
    me: a.me.id,
    isMod: a.isMod,
    mayWrite: a.mayWrite,
    day: a.day,
    planDay: a.planDay,
    days: days
      .map((d) => ({
        day: d.day,
        plan: d.plan,
        notes: d.notes.map((n) => ({
          id: n.id,
          text: n.text,
          by: n.author.name,
          mayDelete: a.isMod || n.authorId === a.me.id,
        })),
        todos: d.todos
          // Said no to: only the people who need to give it to someone else still see it.
          .filter((t) => !t.declinedAt || a.isMod || t.giverId === a.me.id)
          .map((t) => {
            const mine = t.ownerId === a.me.id;
            return {
              id: t.id,
              text: t.text,
              ownerId: t.ownerId,
              owner: t.owner.name,
              dueOn: t.dueOn,
              done: t.doneAt !== null,
              declined: t.declinedAt !== null,
              mine,
              mayTick: !t.declinedAt && (mine || a.isMod),
              mayDecline: mine && t.giverId !== a.me.id && !t.doneAt && !t.declinedAt,
              mayDelete: a.isMod || t.giverId === a.me.id,
            };
          }),
      }))
      .filter((d) => d.plan || d.notes.length || d.todos.length),
    people: a.mayWrite ? [{ id: a.me.id, name: a.me.name }, ...(await helpers(a))] : [],
  };
}

/**
 * Who else a to-do can be given to. Only a host may give one, to people who came or were asked by
 * name, and only to
 * someone they could also write to: an adult cannot put a task on the list of a child they share
 * no class with.
 */
async function helpers(a: Access): Promise<{ id: string; name: string }[]> {
  if (!a.isMod) return [];
  const prisma = db();
  const places = await prisma.meetingAttendee.findMany({
    where: {
      meetingId: a.meeting.id,
      userId: { not: a.me.id },
      state: { in: ["admitted", "ended"] },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: { userId: true },
  });
  // By address it stays unsaid whether there is an account behind it, until they come.
  const asked =
    a.meeting.hostId === a.me.id
      ? await prisma.meetingInvite.findMany({
          where: { meetingId: a.meeting.id, byName: true, userId: { not: null } },
          select: { userId: true },
        })
      : [];
  const ids = [
    ...new Set([...places, ...asked].map((p) => p.userId).filter((x): x is string => x !== null)),
  ];
  if (ids.length === 0) return [];
  const [me, users, blocks, shared] = await Promise.all([
    prisma.user.findUnique({ where: { id: a.me.id }, select: { isMinor: true } }),
    prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        isMinor: true,
        status: true,
        deletionRequestedAt: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: a.me.id, blockedId: { in: ids } },
          { blockedId: a.me.id, blockerId: { in: ids } },
        ],
      },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.classMember.findMany({
      where: {
        userId: { in: ids },
        state: "active",
        classroom: { archivedAt: null, members: { some: { userId: a.me.id, state: "active" } } },
      },
      select: { userId: true },
    }),
  ]);
  const blocked = new Set(blocks.flatMap((b) => [b.blockerId, b.blockedId]));
  const classmates = new Set(shared.map((s) => s.userId));
  return users
    .filter(
      (u) =>
        mayContact({
          self: false,
          blockedEitherWay: blocked.has(u.id),
          otherActive: u.status === "active" && !u.deletionRequestedAt,
          shareClass: classmates.has(u.id),
          bothAdults: !me?.isMinor && !u.isMinor,
        }).ok,
    )
    .map((u) => ({ id: u.id, name: u.name }));
}

async function openDay(meetingId: string, day: string) {
  return db().meetingDay.upsert({
    where: { meetingId_day: { meetingId, day } },
    create: { id: randomUUID(), meetingId, day },
    update: {},
    select: { id: true },
  });
}

export type Written = "ok" | "forbidden" | "full" | "not_theirs";

/** The plan of a day they can see, or one they are about to write. */
export const mayOpenPlan = (a: Access, day: string) =>
  day === a.day || day === a.planDay || mayReadDay(a.readable, day);

/** The plan of one day as it is stored, with its stamp (see lib/draft.ts). */
export async function readPlan(a: Access, day: string) {
  const row = await db().meetingDay.findUnique({
    where: { meetingId_day: { meetingId: a.meeting.id, day } },
    select: { plan: true },
  });
  const value = { plan: row?.plan ?? "", day };
  return { value, stamp: stampOf(value) };
}

export async function savePlan(
  a: Access,
  day: string,
  plan: string,
  stamp: string,
): Promise<"ok" | "forbidden" | "stale"> {
  if (!a.isMod || !a.mayWrite || (day !== a.day && day !== a.planDay)) return "forbidden";
  const now = await readPlan(a, day);
  if (now.stamp !== stamp) return "stale";
  const { id } = await openDay(a.meeting.id, day);
  const { count } = await db().meetingDay.updateMany({
    where: { id, plan: now.value.plan },
    data: { plan },
  });
  return count === 1 ? "ok" : "stale";
}

/**
 * A meeting moved to another time: a plan written for the old day goes with it, as long as
 * nothing was noted on that day and the new one has no plan yet.
 */
export async function moveDay(meetingId: string, from: string, to: string) {
  if (from === to) return;
  const prisma = db();
  if (await prisma.meetingDay.findUnique({ where: { meetingId_day: { meetingId, day: to } } }))
    return;
  await prisma.meetingDay.updateMany({
    where: { meetingId, day: from, notes: { none: {} }, todos: { none: {} } },
    data: { day: to },
  });
}

export async function addNote(a: Access, text: string): Promise<Written> {
  if (!a.mayWrite) return "forbidden";
  const { id: dayId } = await openDay(a.meeting.id, a.day);
  if ((await db().meetingNote.count({ where: { dayId } })) >= LIMITS.notesPerDay) return "full";
  await db().meetingNote.create({ data: { id: randomUUID(), dayId, authorId: a.me.id, text } });
  return "ok";
}

export async function addTodo(
  a: Access,
  t: { text: string; ownerId: string; dueOn: string | null },
): Promise<Written> {
  if (!a.mayWrite) return "forbidden";
  if (t.ownerId !== a.me.id && !(await helpers(a)).some((p) => p.id === t.ownerId))
    return "not_theirs";
  const { id: dayId } = await openDay(a.meeting.id, a.day);
  if ((await db().meetingTodo.count({ where: { dayId } })) >= LIMITS.todosPerDay) return "full";
  await db().meetingTodo.create({
    data: { id: randomUUID(), dayId, giverId: a.me.id, ...t },
  });
  return "ok";
}

/** Tick or untick a to-do: the person doing it, or a host of a meeting they can still open. */
export async function tickTodo(a: Access, id: string, done: boolean): Promise<Written> {
  const { count } = await db().meetingTodo.updateMany({
    where: {
      id,
      day: daysOf(a),
      declinedAt: null,
      ...(a.isMod ? {} : { ownerId: a.me.id }),
    },
    data: { doneAt: done ? new Date() : null },
  });
  return count ? "ok" : "forbidden";
}

/** Delete a note or a to-do: whoever wrote it, or a host. */
export async function removeEntry(a: Access, kind: "note" | "todo", id: string): Promise<Written> {
  const prisma = db();
  // Only what they can see: a co-host who came last week cannot clear last year.
  const day = daysOf(a);
  const { count } =
    kind === "note"
      ? await prisma.meetingNote.deleteMany({
          where: { id, day, ...(a.isMod ? {} : { authorId: a.me.id }) },
        })
      : await prisma.meetingTodo.deleteMany({
          where: { id, day, ...(a.isMod ? {} : { giverId: a.me.id }) },
        });
  return count ? "ok" : "forbidden";
}

/**
 * My own list. These work without the meeting: someone who was removed from it, or left the
 * class, can still finish or refuse what is on their list.
 */
export async function openTodosFor(me: { id: string; email: string }, take = 10) {
  const todos = await db().meetingTodo.findMany({
    where: {
      ownerId: me.id,
      doneAt: null,
      declinedAt: null,
      OR: [{ giverId: null }, { giver: { blockedBy: { none: { blockerId: me.id } } } }],
      day: { meeting: notFromBlocked(me.id) },
    },
    orderBy: [{ dueOn: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    take,
    select: {
      id: true,
      text: true,
      dueOn: true,
      day: { select: { meeting: { select: { id: true, title: true } } } },
    },
  });
  // Only a link that opens something is shown as one.
  const ids = [...new Set(todos.map((t) => t.day.meeting.id))];
  const open = new Set(
    (
      await Promise.all(ids.map(async (id) => ((await meetingForViewer(id, me)) ? id : null)))
    ).filter((id) => id !== null),
  );
  return todos.map((t) => ({ ...t, mayOpen: open.has(t.day.meeting.id) }));
}

export async function finishMyTodo(userId: string, id: string, done: boolean): Promise<boolean> {
  const { count } = await db().meetingTodo.updateMany({
    where: { id, ownerId: userId, declinedAt: null },
    data: { doneAt: done ? new Date() : null },
  });
  return count > 0;
}

export async function declineMyTodo(userId: string, id: string): Promise<boolean> {
  const { count } = await db().meetingTodo.updateMany({
    where: { id, ownerId: userId, doneAt: null, NOT: { giverId: userId } },
    data: { declinedAt: new Date() },
  });
  return count > 0;
}

/** Where a date typed by hand must fall: not before the meeting, and within about two years. */
export function plausibleDue(dueOn: string, timeZone: string, now = new Date()): boolean {
  const check = new Date(`${dueOn}T12:00:00Z`);
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== dueOn) return false;
  const day = (n: number) => utcToZoned(new Date(now.getTime() + n * 86_400_000), timeZone).date;
  return dueOn >= day(-1) && dueOn <= day(732);
}
