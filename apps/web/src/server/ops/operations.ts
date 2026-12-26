import "server-only";
import { moderate } from "../calls/attendees";
import { roomService } from "../calls/media";
import { meetingIdOfRoom } from "../calls/rules";
import { db } from "../db";

const DAY = 86_400_000;
const LIVE_TIMEOUT_MS = 3000;
/** How long a meeting stays shut after staff ended it. */
export const STAFF_CLOSE_HOURS = 24;

export type LiveMeeting = {
  id: string;
  /** The end of the meeting code: enough to match what someone reports, not enough to join. */
  codeEnd: string;
  kind: string;
  hostId: string;
  hostName: string;
  participants: number;
  rooms: number;
  startedAt: Date | null;
  recording: boolean;
};

/**
 * Meetings with people in them now (ADM 3.6), from the media server, which knows who is really
 * connected. Ids, host names and counts only; no titles, chat or media. Null when video calls
 * are not configured or the media server does not answer.
 */
export async function liveMeetings(): Promise<LiveMeeting[] | null> {
  // An answer that takes longer is as good as none, and must not hold up the page.
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<null>((done) => {
    timer = setTimeout(() => done(null), LIVE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([askMediaServer(), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function askMediaServer(): Promise<LiveMeeting[] | null> {
  const service = roomService();
  if (!service) return null;
  let rooms;
  try {
    rooms = await service.listRooms();
  } catch {
    return null;
  }
  // A room's participant count can lag behind, so ask each room who is in it.
  const counted = await Promise.all(
    rooms.slice(0, 500).map(async (r) => ({
      room: r,
      people: await service
        .listParticipants(r.name)
        .then((p) => p.length)
        .catch(() => r.numParticipants),
    })),
  );
  const byMeeting = new Map<string, { participants: number; rooms: number; since: number }>();
  for (const { room: r, people } of counted) {
    if (people === 0) continue;
    const id = meetingIdOfRoom(r.name);
    const cur = byMeeting.get(id) ?? { participants: 0, rooms: 0, since: Infinity };
    cur.participants += people;
    cur.rooms += 1;
    const created = Number(r.creationTime) * 1000;
    if (created > 0) cur.since = Math.min(cur.since, created);
    byMeeting.set(id, cur);
  }
  if (byMeeting.size === 0) return [];
  const meetings = await db().meeting.findMany({
    where: { id: { in: [...byMeeting.keys()] } },
    select: {
      id: true,
      code: true,
      kind: true,
      hostId: true,
      recordingSince: true,
      host: { select: { name: true } },
    },
  });
  return meetings
    .map((m) => {
      const live = byMeeting.get(m.id)!;
      return {
        id: m.id,
        codeEnd: m.code.slice(-3),
        kind: m.kind,
        hostId: m.hostId,
        hostName: m.host.name,
        participants: live.participants,
        rooms: live.rooms,
        startedAt: Number.isFinite(live.since) ? new Date(live.since) : null,
        recording: m.recordingSince !== null,
      };
    })
    .sort((a, b) => b.participants - a.participants);
}

/** Class counts and growth (ADM 3.7). Counts only, no content. */
export async function classroomStats() {
  const prisma = db();
  const [classes, archived, teachers, students, assignments, submissions, turnedIn] =
    await Promise.all([
      prisma.classroom.count({ where: { archivedAt: null } }),
      prisma.classroom.count({ where: { archivedAt: { not: null } } }),
      prisma.classMember
        .groupBy({
          by: ["userId"],
          where: { role: { in: ["owner", "coteacher"] }, state: "active" },
        })
        .then((r) => r.length),
      prisma.classMember
        .groupBy({ by: ["userId"], where: { role: "student", state: "active" } })
        .then((r) => r.length),
      prisma.assignment.count(),
      prisma.submission.count(),
      prisma.submission.count({ where: { turnedInAt: { not: null } } }),
    ]);
  return { classes, archived, teachers, students, assignments, submissions, turnedIn };
}

/** Product use in the last 30 days and the 30 before them (ADM 3.5, aggregated). */
export async function usageStats(now = new Date()) {
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const [last, before] = await Promise.all([made(ago(30), now), made(ago(60), ago(30))]);
  return { last, before };
}

async function made(gte: Date, lt: Date) {
  const prisma = db();
  const createdAt = { gte, lt };
  const [people, meetings, boards, classes, messages, recordings] = await Promise.all([
    prisma.user.count({ where: { createdAt } }),
    prisma.meeting.count({ where: { createdAt, kind: { not: "practice" } } }),
    prisma.board.count({ where: { createdAt } }),
    prisma.classroom.count({ where: { createdAt } }),
    prisma.directMessage.count({ where: { createdAt } }),
    prisma.meetingRecording.count({ where: { startedAt: createdAt } }),
  ]);
  return { people, meetings, boards, classes, messages, recordings };
}

/**
 * Storage by type and the largest users by id (ADM 3.9). Sizes only. Recordings are not stored
 * by Connect (D-035), so they are always zero here.
 */
export async function storageStats() {
  const prisma = db();
  const [files, boards, versions, top] = await Promise.all([
    prisma.storedFile.aggregate({ _sum: { sizeBytes: true }, _count: true }),
    prisma.board.aggregate({ _sum: { sizeBytes: true }, _count: true }),
    prisma.boardVersion.aggregate({ _sum: { sizeBytes: true }, _count: true }),
    prisma.storedFile.groupBy({
      by: ["ownerId"],
      _sum: { sizeBytes: true },
      _count: true,
      orderBy: { _sum: { sizeBytes: "desc" } },
      take: 10,
    }),
  ]);
  return {
    files: { count: files._count, bytes: files._sum.sizeBytes ?? 0 },
    boards: { count: boards._count, bytes: boards._sum.sizeBytes ?? 0 },
    versions: { count: versions._count, bytes: versions._sum.sizeBytes ?? 0 },
    top: top.map((t) => ({ userId: t.ownerId, files: t._count, bytes: t._sum.sizeBytes ?? 0 })),
  };
}

/** Alerts for Admin: open ones first, then the latest resolved. */
export async function alertList() {
  const [open, resolved] = await Promise.all([
    // "critical" sorts before "warning".
    db().opsAlert.findMany({
      where: { resolvedAt: null },
      orderBy: [{ severity: "asc" }, { firstAt: "asc" }],
      take: 50,
    }),
    db().opsAlert.findMany({
      where: { resolvedAt: { not: null } },
      orderBy: { resolvedAt: "desc" },
      take: 10,
    }),
  ]);
  return { open, resolved };
}

/**
 * Emergency end (ADM 3.6): the same "end" a host uses, so everyone leaves every room, and the link
 * stays shut for a day, for the host too. Staff never join or see the call. Returns false when the meeting no longer exists.
 */
export async function endMeetingById(meetingId: string): Promise<boolean> {
  const meeting = await db().meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) return false;
  // Closed first, so nobody can walk back in while the rooms are being emptied.
  await db().meeting.update({
    where: { id: meetingId },
    data: { closedUntil: new Date(Date.now() + STAFF_CLOSE_HOURS * 3_600_000) },
  });
  await moderate(meeting, "end", undefined, "staff");
  return true;
}
