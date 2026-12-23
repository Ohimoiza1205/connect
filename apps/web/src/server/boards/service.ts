import "server-only";
import { randomUUID } from "node:crypto";
import * as Y from "yjs";
import type { Board } from "@/generated/prisma/client";
import { db } from "../db";
import { effectiveRole, meetingIsOpen } from "../calls/rules";
import {
  boardRoleFor,
  canOnBoard,
  meetingBoardRoleFor,
  type BoardRole,
  type LinkAccess,
} from "../policy";
import { closeBoardConnections } from "./collab";

const MEMBER_ROLES = {
  where: { state: "active" },
  select: { userId: true, role: true },
} as const;

export const MAX_TITLE = 120;
/** Biggest board accepted for a saved version (images and PDF pages make boards large). */
export const MAX_BOARD_BYTES = 50 * 1024 * 1024;
export const MAX_MANUAL_VERSIONS = 50;

export function cleanTitle(raw: string): string {
  const t = raw.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE);
  return t || "Untitled board";
}

/** A board without its drawing, which can be tens of megabytes. */
export type BoardInfo = Omit<Board, "state">;

export type BoardListItem = {
  id: string;
  title: string;
  role: BoardRole;
  editedAt: Date;
  meetingTitle: string | null;
  ownerName: string;
};

/** Your boards and boards shared with you, most recently changed first. */
export async function listBoards(userId: string): Promise<BoardListItem[]> {
  const prisma = db();
  const [own, shared] = await Promise.all([
    prisma.board.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: "desc" },
      take: 200,
      omit: { state: true },
      include: { meeting: { select: { title: true } }, owner: { select: { name: true } } },
    }),
    prisma.boardMember.findMany({
      // role is null for most people (follows the link); NOT on a null column would drop them.
      where: {
        userId,
        OR: [{ role: null }, { role: { not: "removed" } }],
        board: { linkAccess: { not: "none" } },
      },
      orderBy: { openedAt: "desc" },
      take: 200,
      include: {
        board: {
          omit: { state: true },
          include: { meeting: { select: { title: true } }, owner: { select: { name: true } } },
        },
      },
    }),
  ]);
  const item = (b: (typeof own)[number], role: BoardRole): BoardListItem => ({
    id: b.id,
    title: b.title,
    role,
    editedAt: b.editedAt ?? b.createdAt,
    meetingTitle: b.meeting?.title ?? null,
    ownerName: b.owner.name,
  });
  return [
    ...own.map((b) => item(b, "owner")),
    ...shared.flatMap((m) => {
      const role = roleOf(m.board, userId, m.role);
      return role ? [item(m.board, role)] : [];
    }),
  ];
}

export async function createBoard(ownerId: string, title?: string): Promise<Board> {
  return db().board.create({
    data: { id: randomUUID(), ownerId, title: cleanTitle(title ?? "") },
  });
}

function roleOf(
  board: Pick<Board, "meetingId" | "ownerId" | "linkAccess">,
  userId: string,
  memberRole: string | null,
  classRole: "teacher" | "student" | "reviewer" | null = null,
): BoardRole | null {
  if (board.meetingId) return board.ownerId === userId ? "owner" : null;
  return boardRoleFor({
    isOwner: board.ownerId === userId,
    memberRole: (memberRole as "editor" | "viewer" | "removed" | null) ?? null,
    linkAccess: board.linkAccess as LinkAccess,
    classRole,
  });
}

/**
 * The person's best place in a class that uses this board: as classwork or an assignment
 * attachment (teachers edit, students view), or as work a student handed in (teachers view).
 */
async function classRoleForBoard(
  boardId: string,
  userId: string,
): Promise<"teacher" | "student" | "reviewer" | null> {
  const memberships = await db().classMember.findMany({
    where: {
      userId,
      state: "active",
      classroom: {
        OR: [
          { materials: { some: { boardId } } },
          { assignments: { some: { attachments: { some: { boardId } } } } },
        ],
      },
    },
    select: { role: true, classroom: { select: { archivedAt: true } } },
    take: 50,
  });
  // Teachers edit while the class is active; in an archived class everyone only views.
  if (memberships.some((m) => m.role !== "student" && !m.classroom.archivedAt)) return "teacher";
  if (memberships.length > 0) return "student";
  const reviewing = await db().classMember.count({
    where: {
      userId,
      state: "active",
      role: { not: "student" },
      classroom: {
        assignments: { some: { submissions: { some: { items: { some: { boardId } } } } } },
      },
    },
  });
  return reviewing > 0 ? "reviewer" : null;
}

/**
 * Opens a standalone board for a signed-in person, or null when they have no access (callers
 * answer "not found" so a board's existence is not revealed). Opening it from a shared link
 * records the person so the owner sees who has it.
 */
export async function openBoard(
  boardId: string,
  user: { id: string },
): Promise<{ board: BoardInfo; role: BoardRole; locked: boolean } | null> {
  const prisma = db();
  const board = await prisma.board.findUnique({ where: { id: boardId }, omit: { state: true } });
  if (!board) return null;
  if (board.ownerId === user.id) {
    return { board, role: "owner", locked: await handedIn(board) };
  }
  if (board.meetingId) return null;
  const member = await prisma.boardMember.findUnique({
    where: { boardId_userId: { boardId, userId: user.id } },
  });
  const viaLink = roleOf(board, user.id, member?.role ?? null);
  const classRole = await classRoleForBoard(boardId, user.id);
  const role = roleOf(board, user.id, member?.role ?? null, classRole);
  if (!role) return null;
  // Only opening by link adds the person to the board's list of people.
  const locked = await handedIn(board);
  if (!viaLink) return { board, role, locked };
  if (member) {
    await prisma.boardMember.update({ where: { id: member.id }, data: { openedAt: new Date() } });
  } else {
    await prisma.boardMember.upsert({
      where: { boardId_userId: { boardId, userId: user.id } },
      create: { id: randomUUID(), boardId, userId: user.id },
      update: { openedAt: new Date() },
    });
  }
  return { board, role, locked };
}

/**
 * A board its owner turned in as homework is for looking at, for everyone, until they take the
 * work back. Otherwise the teacher could be grading something that keeps changing. The student has
 * to be able to take it back: once they left the class or it was archived, the board is free.
 */
async function handedIn(board: { id: string; ownerId: string }): Promise<boolean> {
  const item = await db().submissionItem.findFirst({
    where: {
      boardId: board.id,
      submission: {
        studentId: board.ownerId,
        state: { not: "draft" },
        assignment: {
          classroom: {
            archivedAt: null,
            members: { some: { userId: board.ownerId, state: "active" } },
          },
        },
      },
    },
    select: { id: true },
  });
  return item !== null;
}

/**
 * What someone with a whiteboard open may do on it at this moment, for the sync server's check of
 * open connections. The same rules as opening it, without recording a visit.
 */
export async function boardAccessNow(
  boardId: string,
  subject: string,
): Promise<"edit" | "view" | "none"> {
  const prisma = db();
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    omit: { state: true },
    include: {
      meeting: {
        include: {
          host: { select: { status: true } },
          classroom: { select: { archivedAt: true, members: MEMBER_ROLES } },
        },
      },
    },
  });
  if (!board) return "none";
  const guest = subject.startsWith("guest:") ? subject.slice(6) : null;
  if (!guest) {
    const user = await prisma.user.findUnique({
      where: { id: subject },
      select: { status: true, onboardedAt: true },
    });
    if (user?.status !== "active" || !user.onboardedAt) return "none";
    if (board.ownerId === subject) return (await handedIn(board)) ? "view" : "edit";
  }
  let role: BoardRole | null;
  if (board.meeting) {
    if (!meetingIsOpen(board.meeting)) return "none";
    const attendee = await prisma.meetingAttendee.findFirst({
      where: {
        meetingId: board.meeting.id,
        state: "admitted",
        ...(guest ? { id: guest, userId: null } : { userId: subject }),
      },
      select: { userId: true, role: true },
    });
    role = attendee ? meetingBoardRole(board, effectiveRole(board.meeting, attendee)) : null;
  } else {
    if (guest) return "none";
    const member = await prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: subject } },
      select: { role: true },
    });
    role = roleOf(board, subject, member?.role ?? null, await classRoleForBoard(boardId, subject));
  }
  if (!role) return "none";
  const locked = !board.meeting && (await handedIn(board));
  return canOnBoard({ role, viewersCanExport: true, locked }, "draw").allowed ? "edit" : "view";
}

/** Only the owner may change these; callers check with canOnBoard first. */
export async function renameBoard(boardId: string, title: string) {
  return db().board.update({ where: { id: boardId }, data: { title: cleanTitle(title) } });
}

export async function setLinkAccess(boardId: string, linkAccess: LinkAccess) {
  await db().board.update({ where: { id: boardId }, data: { linkAccess } });
  await closeBoardConnections(boardId);
}

export async function setViewersCanExport(boardId: string, value: boolean) {
  await db().board.update({ where: { id: boardId }, data: { viewersCanExport: value } });
}

export async function setAttendeesCanDraw(boardId: string, value: boolean) {
  await db().board.update({ where: { id: boardId }, data: { attendeesCanDraw: value } });
  await closeBoardConnections(boardId);
}

export async function setMemberRole(
  boardId: string,
  memberId: string,
  role: "editor" | "viewer" | "removed" | null,
) {
  const res = await db().boardMember.updateMany({
    where: { id: memberId, boardId },
    data: { role },
  });
  if (res.count > 0) await closeBoardConnections(boardId);
  return res.count > 0;
}

export async function boardMembers(boardId: string) {
  return db().boardMember.findMany({
    where: { boardId },
    orderBy: { createdAt: "asc" },
    // Names only: opening someone's link must not hand them your email address, least of all a
    // child's.
    include: { user: { select: { name: true } } },
  });
}

export async function deleteBoard(boardId: string) {
  await db().board.delete({ where: { id: boardId } });
  await closeBoardConnections(boardId);
}

/** A Yjs update sent by a browser: checked by applying it to an empty document. */
export function validBoardState(bytes: Uint8Array): boolean {
  if (bytes.length === 0 || bytes.length > MAX_BOARD_BYTES) return false;
  try {
    const doc = new Y.Doc();
    Y.applyUpdate(doc, bytes);
    return true;
  } catch {
    return false;
  }
}

export async function saveVersion(opts: {
  boardId: string;
  userId: string | null;
  state: Uint8Array;
  kind: "manual" | "before_restore";
  label?: string | null;
}) {
  const prisma = db();
  const version = await prisma.boardVersion.create({
    data: {
      id: randomUUID(),
      boardId: opts.boardId,
      kind: opts.kind,
      label: opts.label?.trim().slice(0, 80) || null,
      createdById: opts.userId,
      state: Buffer.from(opts.state),
      sizeBytes: opts.state.length,
    },
    select: { id: true, createdAt: true },
  });
  // Keep the newest manual versions; automatic ones are pruned by the sync server.
  const old = await prisma.boardVersion.findMany({
    where: { boardId: opts.boardId, kind: { not: "auto" } },
    orderBy: { createdAt: "desc" },
    skip: MAX_MANUAL_VERSIONS,
    select: { id: true },
  });
  if (old.length > 0) {
    await prisma.boardVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });
  }
  return version;
}

export async function listVersions(boardId: string) {
  return db().boardVersion.findMany({
    where: { boardId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, kind: true, label: true, createdAt: true, sizeBytes: true },
  });
}

export async function versionState(boardId: string, versionId: string) {
  const v = await db().boardVersion.findFirst({
    where: { id: versionId, boardId },
    select: { state: true },
  });
  return v ? new Uint8Array(v.state) : null;
}

// Meeting boards ----------------------------------------------------------------------------

/** The meeting's board, created the first time someone opens it. The host owns it. */
export async function meetingBoard(meeting: { id: string; hostId: string; title: string }) {
  const prisma = db();
  const existing = await prisma.board.findUnique({ where: { meetingId: meeting.id } });
  if (existing) return existing;
  try {
    return await prisma.board.create({
      data: {
        id: randomUUID(),
        ownerId: meeting.hostId,
        meetingId: meeting.id,
        title: cleanTitle(`${meeting.title} board`),
      },
    });
  } catch {
    // Two people opened it at the same moment: the other request created it.
    return prisma.board.findUniqueOrThrow({ where: { meetingId: meeting.id } });
  }
}

export function meetingBoardRole(
  board: Pick<Board, "attendeesCanDraw">,
  attendeeRole: "host" | "cohost" | "participant" | "guest" | null,
): BoardRole | null {
  return meetingBoardRoleFor({ attendeeRole, attendeesCanDraw: board.attendeesCanDraw });
}
