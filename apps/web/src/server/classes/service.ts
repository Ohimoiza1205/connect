import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { Classroom, ClassMember, Prisma } from "@/generated/prisma/client";
import { serverEnv } from "@/lib/env";
import { blockersOf } from "../messages/service";
import { normaliseEmail, randomToken, sha256 } from "../crypto";
import { db } from "../db";
import { notify } from "../notify/service";
import { tellIfClassEnds } from "./leaving";
import { liveClassesFor } from "./live";
import { queueEmails } from "../email/outbox";
import { classInviteEmail } from "../mail";
import { newMeetingCode } from "../meetings/code";
import { errorText, log } from "../ops/log";
import { canInClass, type ClassAction, type ClassRole } from "../policy";
import { closeBoardConnections, closeSubjectConnections } from "../boards/collab";
import { copyForClass } from "../boards/service";
import {
  closeMeeting,
  closeMeetingBoards,
  deletingMeetings,
  revokeMeetingAccess,
} from "../calls/live";
import { roomService } from "../calls/media";
import { newClassCode } from "./code";
import { USER_QUOTA_BYTES } from "./files";
import type { ScanState } from "../scan/service";

export const MAX_INVITES_PER_SEND = 150;
const INVITE_DAYS = 14;

export type ClassView = { classroom: Classroom; member: ClassMember; role: ClassRole };

/** Short text fields, trimmed, with an upper length. */
export function clip(value: string | null | undefined, max: number): string | null {
  const v = (value ?? "").trim();
  return v ? v.slice(0, max) : null;
}

export function classLink(code: string): string {
  return new URL(`/classes/join/${code}`, serverEnv().APP_URL).toString();
}

/**
 * The class as an active member sees it, or null. Callers answer "not found" for null, so a
 * class's existence is never revealed to outsiders (SEC-10).
 */
export async function classForMember(classId: string, userId: string): Promise<ClassView | null> {
  if (!/^[0-9a-f-]{36}$/.test(classId)) return null;
  const member = await db().classMember.findUnique({
    where: { classId_userId: { classId, userId } },
    include: { classroom: true },
  });
  if (!member || member.state !== "active") return null;
  const { classroom, ...m } = member;
  return { classroom, member: m, role: m.role as ClassRole };
}

/** Same as classForMember, and checks one action with the policy module. */
export async function classFor(
  classId: string,
  userId: string,
  action: ClassAction,
  targetRole?: ClassRole,
): Promise<ClassView | null> {
  const view = await classForMember(classId, userId);
  if (!view) return null;
  const { classroom } = view;
  const decision = canInClass(
    {
      role: view.role,
      settings: {
        studentsCanPost: classroom.studentsCanPost,
        studentsCanComment: classroom.studentsCanComment,
      },
      archived: Boolean(classroom.archivedAt),
      targetRole,
    },
    action,
  );
  return decision.allowed ? view : null;
}

/**
 * Work waiting for a grade from this teacher, per assignment, oldest due first. Counts only
 * students who are still in the class: nobody can grade the others, so they must not be asked to.
 */
export async function waitingForGrade(teacherId: string, take = 300) {
  return db().$queryRaw<
    { id: string; title: string; classId: string; className: string; count: number }[]
  >`
    SELECT a.id, a.title, a."classId", c.name AS "className", count(*)::int AS count
    FROM "class_member" t
    JOIN "classroom" c ON c.id = t."classId" AND c."archivedAt" IS NULL
    JOIN "assignment" a ON a."classId" = c.id
    JOIN "submission" s ON s."assignmentId" = a.id AND s.state = 'turned_in'
    JOIN "class_member" m
      ON m."classId" = c.id AND m."userId" = s."studentId" AND m.role = 'student' AND m.state = 'active'
    WHERE t."userId" = ${teacherId} AND t.state = 'active' AND t.role <> 'student'
    GROUP BY a.id, c.id
    ORDER BY a."dueAt" NULLS LAST, a.id
    LIMIT ${take}`;
}

export type ClassNews = {
  due?: { id: string; title: string; at: Date };
  toGrade: number;
  /** Work that came back in the last three days. */
  returned?: { id: string; title: string; grade: number | null; points: number | null; at: Date };
  /** The code of the class meeting, while people are in it. */
  live?: string;
};

/** What is next in each class: a meeting that is on, work to grade, work returned, work due. */
export async function classNews(userId: string, now = new Date()) {
  const prisma = db();
  const [due, toGrade, returned, live] = await Promise.all([
    prisma.assignment.findMany({
      where: {
        publishedAt: { not: null },
        dueAt: { gte: now },
        classroom: {
          archivedAt: null,
          members: { some: { userId, state: "active", role: "student" } },
        },
        submissions: { none: { studentId: userId, state: { not: "draft" } } },
      },
      orderBy: { dueAt: "asc" },
      take: 300,
      select: { id: true, classId: true, title: true, dueAt: true },
    }),
    waitingForGrade(userId),
    prisma.submission.findMany({
      where: {
        studentId: userId,
        state: "returned",
        returnedAt: { gte: new Date(now.getTime() - 3 * 86_400_000) },
        assignment: {
          classroom: { archivedAt: null, members: { some: { userId, state: "active" } } },
        },
      },
      orderBy: { returnedAt: "desc" },
      take: 100,
      select: {
        returnedAt: true,
        returnedGrade: true,
        assignment: { select: { id: true, classId: true, title: true, points: true } },
      },
    }),
    liveClassesFor(userId, now),
  ]);
  const news = new Map<string, ClassNews>();
  const of = (id: string) => {
    if (!news.has(id)) news.set(id, { toGrade: 0 });
    return news.get(id)!;
  };
  for (const a of due) of(a.classId).due ??= { id: a.id, title: a.title, at: a.dueAt! };
  for (const a of toGrade) of(a.classId).toGrade += a.count;
  for (const s of returned) {
    of(s.assignment.classId).returned ??= {
      id: s.assignment.id,
      title: s.assignment.title,
      grade: s.returnedGrade,
      points: s.assignment.points,
      at: s.returnedAt!,
    };
  }
  for (const c of live) of(c.id).live = c.code;
  return news;
}

export async function listClasses(userId: string) {
  const prisma = db();
  const rows = await prisma.classMember.findMany({
    where: { userId },
    include: {
      classroom: { include: { owner: { select: { name: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  // Counted for these classes only: a count inside the query above goes through every class.
  const counts = await prisma.classMember.groupBy({
    by: ["classId"],
    where: { classId: { in: rows.map((r) => r.classId) }, role: "student", state: "active" },
    _count: true,
  });
  const students = new Map(counts.map((c) => [c.classId, c._count]));
  return rows.map((r) => ({
    id: r.classroom.id,
    name: r.classroom.name,
    section: r.classroom.section,
    teacher: r.classroom.owner.name,
    role: r.role as ClassRole,
    pending: r.state === "pending",
    archived: Boolean(r.classroom.archivedAt),
    students: students.get(r.classId) ?? 0,
  }));
}

async function withUniqueClassCode<T>(create: (code: string) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await create(newClassCode());
    } catch (error) {
      const clash = (error as { code?: string }).code === "P2002";
      if (!clash || attempt >= 4) throw error;
    }
  }
}

export async function createClass(
  ownerId: string,
  input: { name: string; section: string | null; description: string | null },
): Promise<Classroom> {
  const id = randomUUID();
  return withUniqueClassCode((code) =>
    db().classroom.create({
      data: {
        id,
        ownerId,
        code,
        name: input.name,
        section: input.section,
        description: input.description,
        members: { create: { id: randomUUID(), userId: ownerId, role: "owner" } },
      },
    }),
  );
}

export async function updateClass(
  classId: string,
  data: Partial<
    Pick<
      Classroom,
      "name" | "section" | "description" | "joinApproval" | "studentsCanPost" | "studentsCanComment"
    >
  >,
) {
  const c = await db().classroom.update({ where: { id: classId }, data });
  if (data.name && c.meetingId) {
    await db().meeting.update({ where: { id: c.meetingId }, data: { title: data.name } });
  }
  return c;
}

export async function resetClassCode(classId: string) {
  return withUniqueClassCode((code) =>
    db().classroom.update({ where: { id: classId }, data: { code } }),
  );
}

export type JoinResult =
  { kind: "joined" | "pending" | "already"; classId: string } | { kind: "not_found" };

/** Join with a class code or link (CLS-02). Archived classes cannot be joined. */
export async function joinByCode(userId: string, code: string): Promise<JoinResult> {
  const prisma = db();
  const c = await prisma.classroom.findUnique({ where: { code } });
  if (!c || c.archivedAt) return { kind: "not_found" };
  const existing = await prisma.classMember.findUnique({
    where: { classId_userId: { classId: c.id, userId } },
  });
  if (existing) {
    return { kind: existing.state === "active" ? "already" : "pending", classId: c.id };
  }
  const removal = { classId_userId: { classId: c.id, userId } };
  const removed = () => prisma.classRemoval.findUnique({ where: { ...removal, left: false } });
  const wasRemoved = await removed();
  // Someone a teacher removed knows the code. They can ask, whatever the class's setting (D-063).
  const state = c.joinApproval || wasRemoved ? "pending" : "active";
  // Two taps at once: the second finds the first one's row instead of failing.
  await prisma.classMember.createMany({
    data: [{ id: randomUUID(), classId: c.id, userId, role: "student", state }],
    skipDuplicates: true,
  });
  // Removed while this ran: whoever removes writes that down first and clears the place after.
  if (state === "active" && (await removed())) {
    await prisma.classMember.deleteMany({ where: { classId: c.id, userId, role: "student" } });
    return { kind: "not_found" };
  }
  return { kind: state === "active" ? "joined" : "pending", classId: c.id };
}

/** Email invitations (CLS-02). Returns how many were sent. */
export async function inviteByEmail(
  view: ClassView,
  inviter: { id: string; name: string },
  emails: string[],
  role: "coteacher" | "student",
): Promise<number> {
  const prisma = db();
  const list = [...new Set(emails.map(normaliseEmail))].slice(0, MAX_INVITES_PER_SEND);
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000);
  const silent = await blockersOf(inviter.id, list);
  let sent = 0;
  for (const email of list) {
    const token = randomToken();
    await prisma.classInvite.upsert({
      where: { classId_email: { classId: view.classroom.id, email } },
      create: {
        id: randomUUID(),
        classId: view.classroom.id,
        email,
        role,
        tokenHash: sha256(token),
        invitedById: inviter.id,
        expiresAt,
      },
      // createdAt too: a new invitation is a new decision, also about someone who was removed.
      update: {
        role,
        tokenHash: sha256(token),
        invitedById: inviter.id,
        createdAt: new Date(),
        expiresAt,
      },
    });
    sent++;
    // Someone who blocked the inviter hears nothing, and the inviter is not told (COM-05).
    if (silent.has(email)) continue;
    // The class is named too: once used, the same link opens the class for whoever is in it.
    const link = new URL(
      `/classes/invite/${token}?class=${view.classroom.id}`,
      serverEnv().APP_URL,
    ).toString();
    await queueEmails([
      {
        kind: "class_invite",
        // Sending again makes a new link and ends the old one.
        about: `class:${view.classroom.id}`,
        email: classInviteEmail(email, {
          className: view.classroom.name,
          teacher: inviter.name,
          role,
          link,
        }),
      },
    ]);
  }
  return sent;
}

export type InviteResult =
  { kind: "joined"; classId: string } | { kind: "wrong_account" } | { kind: "invalid" };

export type InviteView =
  | { kind: "open"; className: string; teacher: string | null; role: string }
  | { kind: "member"; classId: string }
  | { kind: "wrong_account" }
  | { kind: "invalid" };

/** What an invitation link is for, before anyone presses. Others learn nothing about the class. */
export async function viewInvite(
  user: { id: string; email: string },
  token: string,
  classId: string,
): Promise<InviteView> {
  const prisma = db();
  const invite = await prisma.classInvite.findUnique({
    where: { tokenHash: sha256(token) },
    include: { classroom: { select: { name: true, archivedAt: true } } },
  });
  if (!invite) {
    const place = await classForMember(classId, user.id);
    return place ? { kind: "member", classId } : { kind: "invalid" };
  }
  if (normaliseEmail(user.email) !== invite.email) return { kind: "wrong_account" };
  if (invite.expiresAt < new Date() || invite.classroom.archivedAt) return { kind: "invalid" };
  const teacher = await prisma.user.findUnique({
    where: { id: invite.invitedById },
    select: { name: true },
  });
  return {
    kind: "open",
    className: invite.classroom.name,
    teacher: teacher?.name ?? null,
    role: invite.role,
  };
}

/**
 * Accept an email invitation. The invite works only for the account with the invited address,
 * so a forwarded link cannot be used by someone else. Invited people skip teacher approval.
 */
export async function acceptInvite(
  user: { id: string; email: string },
  token: string,
): Promise<InviteResult> {
  const prisma = db();
  const invite = await prisma.classInvite.findUnique({
    where: { tokenHash: sha256(token) },
    include: { classroom: true },
  });
  if (!invite || invite.expiresAt < new Date() || invite.classroom.archivedAt) {
    return { kind: "invalid" };
  }
  if (normaliseEmail(user.email) !== invite.email) {
    return { kind: "wrong_account" };
  }
  const place = { classId_userId: { classId: invite.classId, userId: user.id } };
  // Invited before a teacher removed them: that invitation is over.
  const removal = await prisma.classRemoval.findUnique({ where: { ...place, left: false } });
  if (removal && removal.removedAt >= invite.createdAt) return { kind: "invalid" };
  await prisma.classRemoval.deleteMany({ where: { classId: invite.classId, userId: user.id } });
  const existing = await prisma.classMember.findUnique({ where: place });
  if (existing) {
    // Keep owners as owners; otherwise the invitation's role and approval apply.
    if (existing.role !== "owner") {
      const role =
        existing.role === "coteacher" && existing.state === "active" ? "coteacher" : invite.role;
      await prisma.classMember.update({
        where: { id: existing.id },
        data: { role, state: "active" },
      });
    }
  } else {
    await prisma.classMember.create({
      data: { id: randomUUID(), classId: invite.classId, userId: user.id, role: invite.role },
    });
  }
  await prisma.classInvite.delete({ where: { id: invite.id } });
  if (invite.role === "coteacher") await tellIfClassEnds(invite.classId).catch(notTold);
  return { kind: "joined", classId: invite.classId };
}

export async function people(classId: string) {
  const prisma = db();
  const [members, invites, removals] = await Promise.all([
    prisma.classMember.findMany({
      where: { classId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
      take: 1000,
    }),
    prisma.classInvite.findMany({
      where: { classId, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "asc" },
      take: 500,
    }),
    prisma.classRemoval.findMany({
      where: {
        classId,
        left: false,
        user: { classMemberships: { some: { classId, state: "pending" } } },
      },
      select: { userId: true, removedAt: true },
    }),
  ]);
  return { members, invites, removedAt: new Map(removals.map((r) => [r.userId, r.removedAt])) };
}

export async function approveMember(
  classId: string,
  userId: string,
  approve: boolean,
  deciderId: string,
) {
  const prisma = db();
  const where = { classId, userId, state: "pending" };
  const answered = approve
    ? await prisma.classMember.updateMany({ where, data: { state: "active" } })
    : await prisma.classMember.deleteMany({ where });
  // Pressed twice, or by two teachers: the student hears it once.
  if (answered.count === 0) return;
  if (approve) await prisma.classRemoval.deleteMany({ where: { classId, userId } });
  const c = await prisma.classroom.findUnique({ where: { id: classId }, select: { name: true } });
  if (!c) return;
  await notify([userId], {
    type: "class_place",
    title: approve ? `You are now in ${c.name}` : `You were not added to ${c.name}`,
    body: approve ? undefined : "If you think this is a mistake, ask your teacher.",
    href: approve ? `/classes/${classId}` : "/classes",
    actorId: deciderId,
  });
}

/**
 * Remove a member, or let them leave. Their posts stay; they lose access to the class. Someone who
 * was removed can come back only when a teacher says so (D-063).
 */
export async function removeMember(classId: string, userId: string, how: "removed" | "left") {
  const prisma = db();
  // Written down first. For someone who leaves it only means that they can still block or report
  // the people they were with; it does not stop them from coming back.
  if (how === "removed") {
    await prisma.classRemoval.upsert({
      where: { classId_userId: { classId, userId } },
      create: { classId, userId },
      update: { removedAt: new Date(), left: false },
    });
  } else {
    // Never over a removal: asking to come back and leaving again would wipe it out.
    await prisma.classRemoval.createMany({
      data: [{ classId, userId, left: true }],
      skipDuplicates: true,
    });
    await prisma.classRemoval.updateMany({
      where: { classId, userId, left: true },
      data: { removedAt: new Date() },
    });
  }
  const [removed, user, c] = await Promise.all([
    prisma.classMember.deleteMany({ where: { classId, userId, role: { not: "owner" } } }),
    prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
    prisma.classroom.findUnique({
      where: { id: classId },
      select: { meetingId: true, ownerId: true },
    }),
  ]);
  if (removed.count === 0) return;
  // Whiteboards they gave to the class: the class keeps the drawing, they keep their own.
  if (c) await keepBoardsOf(classId, userId, c.ownerId);
  // An unused invitation would let them straight back in, past the teacher.
  if (user) {
    // Neither may one that a removed teacher sent, perhaps to a second address of their own.
    await prisma.classInvite.deleteMany({
      where: {
        classId,
        OR: [
          { email: normaliseEmail(user.email) },
          ...(how === "removed" ? [{ invitedById: userId }] : []),
        ],
      },
    });
  }
  await Promise.all([
    c?.meetingId ? revokeMeetingAccess(c.meetingId, [userId]) : undefined,
    // Class boards they have open; anything they may still see reconnects by itself.
    closeSubjectConnections(userId),
  ]);
  // The last other teacher, while the owner is going: now the class ends. Last, because a fault
  // here must not leave them with access.
  await tellIfClassEnds(classId).catch(notTold);
}

const notTold = (e: unknown) => log("error", "class_end_not_told", { error: errorText(e) });

/**
 * The owner of a whiteboard can always draw on it. When a co-teacher goes, the class gets a copy
 * that belongs to the class's owner, so nobody outside the class draws in front of it.
 */
export async function keepBoardsOf(classId: string, userId: string, ownerId: string) {
  const prisma = db();
  const theirs = { boardId: { not: null }, board: { ownerId: userId } } as const;
  const [materials, attached] = await Promise.all([
    prisma.classMaterial.findMany({ where: { classId, ...theirs }, select: { boardId: true } }),
    prisma.assignmentAttachment.findMany({
      where: { assignment: { classId }, ...theirs },
      select: { boardId: true },
    }),
  ]);
  for (const boardId of new Set([...materials, ...attached].map((m) => m.boardId!))) {
    const copy = await copyForClass(boardId, ownerId);
    if (!copy) continue;
    await prisma.classMaterial.updateMany({
      where: { classId, boardId },
      data: { boardId: copy },
    });
    await prisma.assignmentAttachment.updateMany({
      where: { assignment: { classId }, boardId },
      data: { boardId: copy },
    });
    // Everyone who has it open looks again, and pupils no longer have a way to the old one.
    await closeBoardConnections(boardId);
  }
}

export async function cancelInvite(classId: string, inviteId: string) {
  await db().classInvite.deleteMany({ where: { classId, id: inviteId } });
}

/** The owner hands the class to a co-teacher and becomes a co-teacher. */
export async function transferOwnership(c: Classroom, toUserId: string): Promise<boolean> {
  const prisma = db();
  const target = await prisma.classMember.findUnique({
    where: { classId_userId: { classId: c.id, userId: toUserId } },
  });
  if (!target || target.role !== "coteacher" || target.state !== "active") return false;
  const done = await prisma.$transaction(async (tx) => {
    // Claimed first: a class handed to two people at the same moment goes to exactly one.
    const claimed = await tx.classroom.updateMany({
      where: { id: c.id, ownerId: c.ownerId },
      data: { ownerId: toUserId },
    });
    if (claimed.count !== 1) return false;
    await tx.classMember.update({ where: { id: target.id }, data: { role: "owner" } });
    await tx.classMember.update({
      where: { classId_userId: { classId: c.id, userId: c.ownerId } },
      data: { role: "coteacher" },
    });
    if (c.meetingId) {
      await tx.meeting.update({ where: { id: c.meetingId }, data: { hostId: toUserId } });
      // The class meeting's whiteboard belongs to the class too, not to whoever started it.
      await tx.board.updateMany({
        where: { meetingId: c.meetingId },
        data: { ownerId: toUserId },
      });
    }
    return true;
  });
  if (done && c.meetingId) await closeMeetingBoards(c.meetingId);
  if (done) await tellIfClassEnds(c.id).catch(notTold);
  return done;
}

export async function setArchived(classId: string, archived: boolean) {
  const c = await db().classroom.update({
    where: { id: classId },
    data: { archivedAt: archived ? new Date() : null },
    select: { meeting: { select: { id: true, breakoutCount: true } } },
  });
  if (archived && c.meeting) await closeMeeting(c.meeting);
}

/** Deletes the class with its posts, materials and uploaded files. */
export async function deleteClass(c: Classroom) {
  const prisma = db();
  const files = await prisma.classMaterial.findMany({
    where: { classId: c.id, fileId: { not: null } },
    select: { fileId: true },
  });
  await deletingMeetings({ id: c.meetingId ?? "" }, () =>
    prisma.$transaction([
      prisma.storedFile.deleteMany({
        where: { id: { in: files.map((f) => f.fileId).filter((x): x is string => Boolean(x)) } },
      }),
      prisma.classroom.delete({ where: { id: c.id } }),
      ...(c.meetingId ? [prisma.meeting.delete({ where: { id: c.meetingId } })] : []),
    ]),
  );
}

// Stream (CLS-04, COM-02)

/** Posts on one page of the stream, and the most comments shown under one. */
const POSTS = 25;
const COMMENTS = 200;

/** One page of posts, newest first. `before` is the last post of the page before it. */
export async function stream(classId: string, before?: string) {
  const prisma = db();
  const last = before
    ? await prisma.classPost.findFirst({
        where: { id: before, classId },
        select: { createdAt: true },
      })
    : null;
  const rows = await prisma.classPost.findMany({
    where: { classId, sendAt: null, ...(last ? { createdAt: { lt: last.createdAt } } : {}) },
    orderBy: { createdAt: "desc" },
    take: POSTS + 1,
    include: {
      author: { select: { id: true, name: true } },
      comments: {
        // The newest ones, so a new comment always shows. Turned round below.
        orderBy: { createdAt: "desc" },
        take: COMMENTS,
        include: { author: { select: { id: true, name: true } } },
      },
    },
  });
  const page = rows.slice(0, POSTS);
  const more = rows.length > POSTS;
  // Work that was set in the same days, so the stream tells everything that happened.
  const work = await prisma.assignment.findMany({
    where: {
      classId,
      publishedAt: {
        not: null,
        ...(last ? { lt: last.createdAt } : {}),
        ...(more ? { gte: page.at(-1)!.createdAt } : {}),
      },
    },
    orderBy: { publishedAt: "desc" },
    take: POSTS,
    select: { id: true, title: true, dueAt: true, publishedAt: true },
  });
  return {
    work: work.map(({ publishedAt, ...w }) => ({ ...w, createdAt: publishedAt! })),
    posts: page.map((p) => ({ ...p, comments: p.comments.toReversed() })),
    older: more ? page.at(-1)!.id : null,
    first: !last,
  };
}

/** The next work to hand in, at most two. A student does not see what they already turned in. */
export async function dueNext(classId: string, studentId: string | null, now = new Date()) {
  return db().assignment.findMany({
    where: {
      classId,
      publishedAt: { not: null },
      dueAt: { gt: now },
      ...(studentId
        ? { submissions: { none: { studentId, state: { in: ["turned_in", "returned"] } } } }
        : {}),
    },
    orderBy: { dueAt: "asc" },
    take: 2,
    select: { id: true, title: true, dueAt: true },
  });
}

/** False when this very post is there already (see once.ts). */
export async function createPost(
  id: string,
  classId: string,
  authorId: string,
  body: string,
  sendAt: Date | null = null,
) {
  const r = await db().classPost.createMany({
    data: { id, classId, authorId, body, sendAt },
    skipDuplicates: true,
  });
  return r.count > 0;
}

/** What this teacher wrote for later in this class, soonest first. */
export async function postsForLater(classId: string, authorId: string) {
  return db().classPost.findMany({
    where: { classId, authorId, sendAt: { not: null } },
    orderBy: { sendAt: "asc" },
    select: { id: true, body: true, sendAt: true },
    take: 50,
  });
}

export async function postInClass(postId: string, classId: string) {
  return db().classPost.findFirst({ where: { id: postId, classId } });
}

export async function deletePost(postId: string) {
  await db().classPost.delete({ where: { id: postId } });
}

export async function createComment(id: string, postId: string, authorId: string, body: string) {
  await db().classComment.createMany({
    data: { id, postId, authorId, body },
    skipDuplicates: true,
  });
}

export async function commentInClass(commentId: string, classId: string) {
  return db().classComment.findFirst({ where: { id: commentId, post: { classId } } });
}

export async function deleteComment(commentId: string) {
  await db().classComment.delete({ where: { id: commentId } });
}

// Classwork materials (CLS-05)

export async function materials(classId: string) {
  return db().classMaterial.findMany({
    where: { classId },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      author: { select: { name: true } },
      file: { select: { id: true, name: true, mime: true, sizeBytes: true, scan: true } },
      board: { select: { id: true, title: true } },
    },
  });
}

export async function addLinkMaterial(
  classId: string,
  authorId: string,
  input: { title: string; description: string | null; url: string },
) {
  return db().classMaterial.create({
    data: { id: randomUUID(), classId, authorId, kind: "link", ...input },
  });
}

/** Teachers can add their own standalone boards; class members then open them (D-031). */
export async function addBoardMaterial(
  classId: string,
  authorId: string,
  input: { title: string | null; description: string | null; boardId: string },
): Promise<boolean> {
  const prisma = db();
  const board = await prisma.board.findFirst({
    where: { id: input.boardId, ownerId: authorId, meetingId: null },
  });
  if (!board) return false;
  await prisma.classMaterial.create({
    data: {
      id: randomUUID(),
      classId,
      authorId,
      kind: "board",
      title: input.title ?? board.title,
      description: input.description,
      boardId: board.id,
    },
  });
  return true;
}

export async function addFileMaterial(
  classId: string,
  authorId: string,
  input: { title: string | null; description: string | null },
  file: { name: string; mime: string; bytes: Uint8Array; scan: ScanState },
): Promise<boolean> {
  const fileId = await storeFile(authorId, file);
  if (!fileId) return false;
  await db().classMaterial.create({
    data: {
      id: randomUUID(),
      classId,
      authorId,
      kind: "file",
      title: input.title ?? file.name,
      description: input.description,
      fileId,
    },
  });
  return true;
}

function sha256Bytes(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

export async function usedBytes(
  userId: string,
  prisma: Prisma.TransactionClient = db(),
): Promise<number> {
  const files = await prisma.storedFile.aggregate({
    where: { ownerId: userId },
    _sum: { sizeBytes: true },
  });
  // Lessons they kept (D-096) take from the same space.
  const lessons = await prisma.lessonReplay.aggregate({
    where: { authorId: userId },
    _sum: { sizeBytes: true },
  });
  return (files._sum.sizeBytes ?? 0) + (lessons._sum.sizeBytes ?? 0);
}

export async function materialInClass(materialId: string, classId: string) {
  return db().classMaterial.findFirst({ where: { id: materialId, classId } });
}

/** Removing a file material deletes the uploaded file too; boards and links stay where they are. */
export async function deleteMaterial(materialId: string) {
  const prisma = db();
  const m = await prisma.classMaterial.findUnique({ where: { id: materialId } });
  if (!m) return;
  if (m.fileId) await prisma.storedFile.delete({ where: { id: m.fileId } });
  else await prisma.classMaterial.delete({ where: { id: m.id } });
}

/**
 * A file for download. Class materials and assignment attachments: any active member of the
 * class. Work a student handed in: that student and the class's teachers only.
 */
export async function fileForMember(fileId: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/.test(fileId)) return null;
  const file = await db().storedFile.findUnique({
    where: { id: fileId },
    include: {
      blob: true,
      material: { select: { classId: true } },
      attachment: { select: { assignment: { select: { classId: true, publishedAt: true } } } },
      submissionItem: {
        select: {
          submission: {
            select: {
              studentId: true,
              state: true,
              turnedInAt: true,
              assignment: { select: { classId: true } },
            },
          },
        },
      },
      directMessage: {
        select: { conversation: { select: { members: { select: { userId: true } } } } },
      },
    },
  });
  if (!file?.blob) return null;
  // A file sent in a direct message (COM-04): only the two people in that conversation.
  if (file.directMessage) {
    const members = file.directMessage.conversation.members.map((m) => m.userId);
    return members.includes(userId) ? file : null;
  }
  const classId =
    file.material?.classId ??
    file.attachment?.assignment.classId ??
    file.submissionItem?.submission.assignment.classId;
  if (!classId) return null;
  const view = await classForMember(classId, userId);
  if (!view) return null;
  if (file.attachment && view.role === "student" && !file.attachment.assignment.publishedAt)
    return null;
  if (file.submissionItem) {
    const { studentId, state, turnedInAt } = file.submissionItem.submission;
    if (studentId !== userId) {
      // Teachers see work once it is turned in, never while the student is still on it.
      if (view.role === "student" || state === "draft" || !turnedInAt) return null;
      // And only of the students they have: someone who left takes their work with them.
      const theirs = await db().classMember.count({
        where: { classId, userId: studentId, role: "student", state: "active" },
      });
      if (theirs === 0) return null;
    }
  }
  return file;
}

/** Stores an uploaded file (already checked) and returns its id, or null when it does not fit. */
export async function storeFile(
  ownerId: string,
  file: { name: string; mime: string; bytes: Uint8Array; scan: ScanState },
): Promise<string | null> {
  const id = randomUUID();
  const data = Buffer.from(file.bytes);
  return db().$transaction(
    async (tx) => {
      // One at a time for each person, so files sent together cannot all count the same free space.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`files:${ownerId}`}, 0))`;
      if ((await usedBytes(ownerId, tx)) + data.length > USER_QUOTA_BYTES) return null;
      await tx.storedFile.create({
        data: {
          id,
          ownerId,
          name: file.name,
          mime: file.mime,
          sizeBytes: data.length,
          sha256: sha256Bytes(data),
          scan: file.scan,
          blob: { create: { data } },
        },
      });
      return id;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

// Class meeting (CLS-06)

/**
 * The class's standing meeting, created on first use. Its host is the class owner; class
 * members join without the lobby, and guests without an account cannot join.
 */
export async function classMeeting(c: Classroom) {
  const prisma = db();
  if (c.meetingId) {
    const m = await prisma.meeting.findUnique({ where: { id: c.meetingId } });
    if (m && m.status === "scheduled") return m;
  }
  const owner = await prisma.user.findUnique({
    where: { id: c.ownerId },
    select: { timeZone: true },
  });
  for (let attempt = 0; ; attempt++) {
    try {
      const m = await prisma.meeting.create({
        data: {
          id: randomUUID(),
          code: newMeetingCode(),
          hostId: c.ownerId,
          title: c.name,
          kind: "class",
          durationMin: 60,
          timeZone: owner?.timeZone ?? "UTC",
          allowGuests: false,
        },
      });
      // Two teachers pressing Start together must end up in the same meeting.
      const linked = await prisma.classroom.updateMany({
        where: { id: c.id, meetingId: c.meetingId },
        data: { meetingId: m.id },
      });
      if (linked.count === 1) return m;
      await prisma.meeting.delete({ where: { id: m.id } });
      const now = await prisma.classroom.findUniqueOrThrow({
        where: { id: c.id },
        include: { meeting: true },
      });
      if (now.meeting) return now.meeting;
      throw new Error("class meeting changed while starting");
    } catch (error) {
      const clash = (error as { code?: string }).code === "P2002";
      if (!clash || attempt >= 4) throw error;
    }
  }
}

/** How many people are in the class meeting right now (0 when none or unknown). */
export async function inMeetingNow(meetingId: string | null): Promise<number> {
  if (!meetingId) return 0;
  const rooms = roomService();
  if (!rooms) return 0;
  try {
    const people = await Promise.race([
      rooms.listParticipants(meetingId),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
    ]);
    return people.length;
  } catch {
    return 0;
  }
}
