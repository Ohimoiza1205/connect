import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { blockBetween } from "../messages/service";
import { withoutErased } from "@connect/whiteboard-sync";
import * as Y from "yjs";
import type { Board, Prisma } from "@/generated/prisma/client";
import type { KeptDrawing } from "@/lib/kept-drawing";
import { db } from "../db";
import { onceId } from "../once";
import { effectiveRole, meetingIsOpen } from "../calls/rules";
import {
  boardRoleFor,
  canOnBoard,
  meetingBoardRoleFor,
  type BoardRole,
  type LinkAccess,
} from "../policy";
import { closeBoardConnections } from "./collab";
import { keptBoardState } from "./kept-drawing";

const MEMBER_ROLES = {
  where: { state: "active" },
  select: { userId: true, role: true },
} as const;

export const MAX_TITLE = 120;
/** Biggest board accepted for a saved version (images and PDF pages make boards large). */
export const MAX_BOARD_BYTES = 50 * 1024 * 1024;
export const MAX_MANUAL_VERSIONS = 50;
/** Together, for the owner's and for everyone else's: photos make a version tens of megabytes. */
export const MAX_MANUAL_BYTES = 100 * 1024 * 1024;
/** All versions that were saved by hand or before a restore, of all of one person's whiteboards. */
export const MAX_VERSIONS_PER_OWNER = 1024 * 1024 * 1024;

const keptBy = (ownerId: string) => ({ board: { ownerId }, kind: { not: "auto" } });

async function versionBytes(ownerId: string): Promise<number> {
  const all = await db().boardVersion.aggregate({
    where: keptBy(ownerId),
    _sum: { sizeBytes: true },
  });
  return all._sum.sizeBytes ?? 0;
}

/** Whether the owner of this board has kept so many versions that no more fit. */
export async function versionsFull(boardId: string): Promise<boolean> {
  const { ownerId } = await db().board.findUniqueOrThrow({
    where: { id: boardId },
    select: { ownerId: true },
  });
  return (await versionBytes(ownerId)) >= MAX_VERSIONS_PER_OWNER;
}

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
  drawn: boolean;
};

/** Your boards and boards shared with you, most recently changed first. */
export async function listBoards(userId: string): Promise<BoardListItem[]> {
  const prisma = db();
  const [own, shared] = await Promise.all([
    prisma.board.findMany({
      // A meeting's board exists from the first look at it. It is worth listing once drawn on.
      where: { ownerId: userId, OR: [{ meetingId: null }, { editedAt: { not: null } }] },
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
        AND: { OR: [{ direct: true }, { board: { linkAccess: { not: "none" } } }] },
        board: {
          owner: {
            blocking: { none: { blockedId: userId } },
            blockedBy: { none: { blockerId: userId } },
          },
        },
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
    drawn: b.sizeBytes > 0,
  });
  return [
    ...own.map((b) => item(b, "owner")),
    ...shared.flatMap((m) => {
      const role = roleOf(m.board, userId, m);
      return role ? [item(m.board, role)] : [];
    }),
  ];
}

/** The home page drawing, saved as this person's own whiteboard. Saving it twice gives one board. */
export async function createKeptBoard(ownerId: string, drawing: KeptDrawing): Promise<string> {
  // The id comes from the person and the drawing, so a client can never point at another board.
  const h = createHash("sha256").update(`kept:${ownerId}:${drawing.key}`).digest("hex");
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
  const { title, state } = keptBoardState(drawing);
  await db().board.createMany({
    data: {
      id,
      ownerId,
      title: cleanTitle(title),
      state: Buffer.from(state),
      sizeBytes: state.byteLength,
      editedAt: new Date(),
    },
    skipDuplicates: true,
  });
  return id;
}

export async function createBoard(ownerId: string, title?: string): Promise<Board> {
  return db().board.create({
    data: { id: randomUUID(), ownerId, title: cleanTitle(title ?? "") },
  });
}

/**
 * Meetings whose board this person may keep a copy of: they were in the call, and for a class
 * meeting they are still in the class.
 */
const wasThere = (userId: string) =>
  ({
    meeting: {
      attendees: { some: { userId, state: { in: ["admitted", "ended"] } } },
      OR: [
        { classroom: { is: null } },
        { classroom: { is: { members: { some: { userId, state: "active" } } } } },
      ],
    },
  }) satisfies Prisma.BoardWhereInput;

/** The last drawing is written a moment after the call closes. */
const SAVE_MARGIN_MS = 2 * 60_000;
const LONGEST_STAY_MS = 6 * 3_600_000;

/**
 * Until when this person saw the board: null while they may still see it live. Someone from an
 * earlier session gets the board as it was then, not what the host added since.
 */
function sawUntil(attendees: { state: string; updatedAt: Date }[]): Date | null {
  const a = attendees[0];
  if (a?.state === "ended") return new Date(a.updatedAt.getTime() + SAVE_MARGIN_MS);
  // Everyone left and nobody ended the meeting: being let in once does not last for ever.
  const until = a && new Date(a.updatedAt.getTime() + LONGEST_STAY_MS);
  return until && until < new Date() ? until : null;
}

const theirPlace = (userId: string) => ({
  select: { attendees: { where: { userId }, select: { state: true, updatedAt: true } } },
});

/** Boards a person can copy: their own, and those of meetings they were in. */
export async function copyableBoards(userId: string) {
  const rows = await db().board.findMany({
    where: { editedAt: { not: null }, OR: [{ ownerId: userId }, wasThere(userId)] },
    orderBy: { editedAt: "desc" },
    take: 100,
    select: {
      id: true,
      title: true,
      ownerId: true,
      viewersCanExport: true,
      attendeesCanDraw: true,
      createdAt: true,
      meeting: theirPlace(userId),
    },
  });
  return rows
    .filter((b) => {
      const until = b.ownerId === userId ? null : sawUntil(b.meeting?.attendees ?? []);
      return mayCopy(b, userId) && (!until || b.createdAt <= until);
    })
    .map(({ id, title }) => ({ id, title }));
}

/** Copying is a way of taking the drawing away, so it follows the owner's export setting. */
function mayCopy(
  b: { ownerId: string; viewersCanExport: boolean; attendeesCanDraw: boolean },
  userId: string,
) {
  const role = b.ownerId === userId ? "owner" : b.attendeesCanDraw ? "editor" : "viewer";
  return canOnBoard({ role, viewersCanExport: b.viewersCanExport }, "export").allowed;
}

/** A copy of a class's whiteboard for the class's owner, when the person who made it goes. */
export async function copyForClass(boardId: string, ownerId: string): Promise<string | null> {
  const from = await db().board.findUnique({ where: { id: boardId } });
  if (!from) return null;
  const state = from.state ? Buffer.from(withoutErased(from.state)) : null;
  const copy = await db().board.create({
    data: {
      id: randomUUID(),
      ownerId,
      title: from.title,
      ...(state ? { state, sizeBytes: state.length, editedAt: from.editedAt } : {}),
      viewersCanExport: from.viewersCanExport,
    },
    select: { id: true },
  });
  return copy.id;
}

/** A separate board with the same drawing, owned by the person. Null when they may not. */
export async function copyBoard(boardId: string, userId: string, title?: string) {
  const prisma = db();
  const from = await prisma.board.findFirst({
    where: { id: boardId, OR: [{ ownerId: userId }, wasThere(userId)] },
    include: { meeting: theirPlace(userId) },
  });
  if (!from?.state || !mayCopy(from, userId)) return null;
  const until = from.ownerId === userId ? null : sawUntil(from.meeting?.attendees ?? []);
  let drawing: { state: Uint8Array<ArrayBuffer>; sizeBytes: number } | null = {
    state: from.state,
    sizeBytes: from.sizeBytes,
  };
  if (until && from.editedAt && from.editedAt > until) {
    drawing = await prisma.boardVersion.findFirst({
      where: { boardId, createdAt: { lte: until } },
      orderBy: { createdAt: "desc" },
      select: { state: true, sizeBytes: true },
    });
    if (!drawing) return null;
  }
  // A copy is given to other people: a picture that was taken off the board is not in it.
  const state = Buffer.from(withoutErased(drawing.state));
  return prisma.board.create({
    data: {
      id: randomUUID(),
      ownerId: userId,
      title: cleanTitle(title ?? from.title),
      state,
      sizeBytes: state.length,
      editedAt: new Date(),
    },
    select: { id: true, title: true },
  });
}

/** The biggest whiteboard that a whole class may copy: thirty copies of it are kept. */
const MAX_WORKSHEET_BYTES = 10 * 1024 * 1024;

/** Which board is this student's own copy of a whiteboard that came with an assignment. */
export const worksheetCopyId = (assignmentId: string, boardId: string, studentId: string) =>
  onceId("worksheet", studentId, assignmentId, boardId);

/**
 * A student's own copy of a whiteboard attached to an assignment, to write on. There is one for
 * each student: pressed again, or taken off the work and pressed again, it is the same one with
 * what they wrote. The caller has checked that they are a student with this work to do. A copy is
 * theirs to keep, so the owner's export setting counts.
 */
export async function copyWorksheet(
  assignmentId: string,
  boardId: string,
  student: { id: string; name: string },
): Promise<{ id: string; title: string; made: boolean } | "too_big" | "empty" | null> {
  const prisma = db();
  const a = await prisma.assignmentAttachment.findFirst({
    where: { assignmentId, boardId },
    select: {
      board: { select: { title: true, viewersCanExport: true, sizeBytes: true, editedAt: true } },
    },
  });
  if (!a?.board?.viewersCanExport) return null;
  const id = worksheetCopyId(assignmentId, boardId, student.id);
  const have = await prisma.board.findFirst({
    where: { id, ownerId: student.id },
    select: { id: true, title: true, createdAt: true, editedAt: true },
  });
  // Opened while the teacher was still drawing, and nothing written on it yet: it is taken anew.
  const untouched =
    have &&
    (have.editedAt?.getTime() ?? 0) - have.createdAt.getTime() < 2000 &&
    a.board.editedAt !== null &&
    a.board.editedAt > have.createdAt;
  if (have && !untouched) return { id, title: have.title, made: false };
  if (a.board.sizeBytes > MAX_WORKSHEET_BYTES) return "too_big";
  const from = await prisma.board.findUnique({ where: { id: boardId }, select: { state: true } });
  // The teacher may be drawing it at this moment: an empty copy would stay empty for good.
  if (!from?.state) return "empty";
  const state = Buffer.from(withoutErased(from.state));
  if (have) {
    const now = new Date();
    await prisma.board.updateMany({
      where: { id, ownerId: student.id, editedAt: have.editedAt },
      data: { state, sizeBytes: state.length, editedAt: now, createdAt: now },
    });
    return { id, title: have.title, made: false };
  }
  const title = cleanTitle(`${a.board.title} (${student.name})`);
  const r = await prisma.board.createMany({
    data: {
      id,
      ownerId: student.id,
      title,
      state,
      sizeBytes: state.length,
      editedAt: new Date(),
    },
    skipDuplicates: true,
  });
  return { id, title, made: r.count > 0 };
}

/** Boards to choose from: a person's own, with something on them. */
export async function ownBoards(userId: string) {
  return db().board.findMany({
    where: { ownerId: userId, meetingId: null, editedAt: { not: null } },
    orderBy: { editedAt: "desc" },
    take: 60,
    select: { id: true, title: true },
  });
}

/** The drawing of somebody's own standalone board, to use it somewhere else as well. */
export async function ownDrawing(boardId: string, userId: string) {
  const b = await db().board.findFirst({
    where: { id: boardId, ownerId: userId, meetingId: null },
    select: { state: true },
  });
  return b?.state ? withoutErased(b.state) : null;
}

/** What a block does to a share by name or by link. */
const SHUT = { role: "removed", direct: false };

function roleOf(
  board: Pick<Board, "meetingId" | "ownerId" | "linkAccess">,
  userId: string,
  member: { role: string | null; direct: boolean } | null,
  classRole: "teacher" | "student" | "reviewer" | null = null,
): BoardRole | null {
  if (board.meetingId) return board.ownerId === userId ? "owner" : null;
  return boardRoleFor({
    isOwner: board.ownerId === userId,
    memberRole: (member?.role as "editor" | "viewer" | "removed" | null) ?? null,
    direct: member?.direct ?? false,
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
      // Students get what is attached to work once the work is assigned.
      OR: [
        { role: { not: "student" } },
        { classroom: { materials: { some: { boardId } } } },
        {
          classroom: {
            assignments: {
              some: { publishedAt: { not: null }, attachments: { some: { boardId } } },
            },
          },
        },
      ],
    },
    select: { role: true, classroom: { select: { archivedAt: true } } },
    take: 50,
  });
  // Teachers edit while the class is active; in an archived class everyone only views.
  if (memberships.some((m) => m.role !== "student" && !m.classroom.archivedAt)) return "teacher";
  if (memberships.length > 0) return "student";
  // Teachers see work once it is turned in, never while the student is still on it, and only of
  // the students they have now.
  const reviewing = await db().$queryRaw<unknown[]>`
    SELECT 1
    FROM "submission_item" i
    JOIN "submission" s ON s.id = i."submissionId" AND s.state <> 'draft' AND s."turnedInAt" IS NOT NULL
    JOIN "assignment" a ON a.id = s."assignmentId"
    JOIN "class_member" t
      ON t."classId" = a."classId" AND t."userId" = ${userId} AND t.state = 'active' AND t.role <> 'student'
    JOIN "class_member" m
      ON m."classId" = a."classId" AND m."userId" = s."studentId" AND m.state = 'active' AND m.role = 'student'
    WHERE i."boardId" = ${boardId}
    LIMIT 1`;
  return reviewing.length > 0 ? "reviewer" : null;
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
  // A block closes what the two share by link or by name. A class's board stays: a block must not
  // shut a student out of their lesson (D-063). Unblocking brings the access back by itself.
  const given = (await blockBetween(board.ownerId, user.id)) ? SHUT : member;
  const viaLink = roleOf(board, user.id, given);
  const classRole = await classRoleForBoard(boardId, user.id);
  const role = roleOf(board, user.id, given, classRole);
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
      select: { userId: true, role: true, drawAllowed: true },
    });
    role = attendee
      ? meetingBoardRole(board, effectiveRole(board.meeting, attendee), attendee.drawAllowed)
      : null;
  } else {
    if (guest) return "none";
    const member = await prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: subject } },
      select: { role: true, direct: true },
    });
    const given = (await blockBetween(board.ownerId, subject)) ? SHUT : member;
    role = roleOf(board, subject, given, await classRoleForBoard(boardId, subject));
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
  // Choosing what someone may do while the link is off gives them the board by name.
  const board = await db().board.findUnique({
    where: { id: boardId },
    select: { linkAccess: true },
  });
  const named = board?.linkAccess === "none" && (role === "editor" || role === "viewer");
  const res = await db().boardMember.updateMany({
    where: { id: memberId, boardId },
    data: { role, ...(named ? { direct: true } : {}) },
  });
  if (res.count > 0) await closeBoardConnections(boardId);
  return res.count > 0;
}

/** Gives the board to one person by name: they can draw on it, whatever the link says. */
export async function giveBoard(boardId: string, userId: string) {
  await db().boardMember.upsert({
    where: { boardId_userId: { boardId, userId } },
    create: { id: randomUUID(), boardId, userId, role: "editor", direct: true },
    update: { role: "editor", direct: true },
  });
  await closeBoardConnections(boardId);
}

/**
 * Where a board belongs for this person: the homework it is part of, the assignment it came with
 * or the class's materials. The way back from it goes there.
 */
export async function boardPlace(
  boardId: string,
  userId: string,
): Promise<{ href: string; name: string; work: boolean } | null> {
  const prisma = db();
  const [work, attached, material] = await Promise.all([
    prisma.submissionItem.findFirst({
      where: {
        boardId,
        submission: {
          studentId: userId,
          assignment: { classroom: { members: { some: { userId, state: "active" } } } },
        },
      },
      select: { submission: { select: { assignment: true } } },
    }),
    prisma.assignmentAttachment.findFirst({
      where: {
        boardId,
        assignment: {
          OR: [
            {
              publishedAt: { not: null },
              classroom: { members: { some: { userId, state: "active" } } },
            },
            {
              classroom: {
                members: { some: { userId, state: "active", role: { not: "student" } } },
              },
            },
          ],
        },
      },
      select: { assignment: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.classMaterial.findFirst({
      where: { boardId, classroom: { members: { some: { userId, state: "active" } } } },
      select: { classroom: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const a = work?.submission.assignment ?? attached?.assignment;
  if (a)
    return {
      href: `/classes/${a.classId}/assignments/${a.id}`,
      name: a.title,
      work: Boolean(work),
    };
  const c = material?.classroom;
  return c ? { href: `/classes/${c.id}/classwork`, name: c.name, work: false } : null;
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
  // Keep the newest of the owner's versions and the newest of everyone else's, apart: someone with
  // a link must not be able to push out what the owner kept. Automatic ones are pruned by the sync
  // server.
  const { ownerId } = await prisma.board.findUniqueOrThrow({
    where: { id: opts.boardId },
    select: { ownerId: true },
  });
  const kept = await prisma.boardVersion.findMany({
    where: {
      boardId: opts.boardId,
      kind: { not: "auto" },
      ...(opts.userId === ownerId
        ? { createdById: ownerId }
        : { OR: [{ createdById: null }, { createdById: { not: ownerId } }] }),
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, sizeBytes: true },
  });
  let [count, bytes] = [0, 0];
  const old = kept.filter((v, i) => {
    // A small one behind a big one that has to go still fits.
    const fits = count < MAX_MANUAL_VERSIONS && bytes + v.sizeBytes <= MAX_MANUAL_BYTES;
    if (i > 0 && !fits) return true;
    count++;
    bytes += v.sizeBytes;
    return false;
  });
  if (old.length > 0) {
    await prisma.boardVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });
  }
  // The copy before a restore is always made. Over the owner's total, their oldest such copies go.
  if (opts.kind === "before_restore") {
    let over = (await versionBytes(ownerId)) - MAX_VERSIONS_PER_OWNER;
    if (over > 0) {
      const copies = await prisma.boardVersion.findMany({
        where: { ...keptBy(ownerId), kind: "before_restore", id: { not: version.id } },
        orderBy: { createdAt: "asc" },
        select: { id: true, sizeBytes: true },
      });
      const go = copies.filter((c) => {
        if (over <= 0) return false;
        over -= c.sizeBytes;
        return true;
      });
      await prisma.boardVersion.deleteMany({ where: { id: { in: go.map((c) => c.id) } } });
    }
  }
  return { ...version, dropped: old.length };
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
        // A class watches until the teacher hands out the pens.
        attendeesCanDraw:
          (await prisma.classroom.count({ where: { meetingId: meeting.id } })) === 0,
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
  drawAllowed = false,
): BoardRole | null {
  return meetingBoardRoleFor({
    attendeeRole,
    attendeesCanDraw: board.attendeesCanDraw,
    drawAllowed,
  });
}

/** Drawings bigger than this (many photos or PDF pages) have no picture. */
export const MAX_PICTURE_BYTES = 1.5 * 1024 * 1024;

/** The whiteboard a meeting keeps between its days, when there is something to show of it. */
export async function keptBoard(meetingId: string) {
  const b = await db().board.findFirst({
    where: {
      meetingId,
      editedAt: { not: null },
      sizeBytes: { gt: 0, lte: MAX_PICTURE_BYTES },
    },
    select: { id: true, editedAt: true },
  });
  return b ? { id: b.id, editedAt: b.editedAt!.toISOString() } : null;
}
