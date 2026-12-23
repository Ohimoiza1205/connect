import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { closeBoardConnections, closeSubjectConnections } from "../boards/collab";
import { db } from "../db";
import { log } from "../ops/log";
import { roomService } from "./media";
import { sawLive } from "./session";
import { allRooms, meetingIdOfRoom, meetingIsOpen } from "./rules";

/**
 * Ending access that is already in use (SEC-02, SEC-11). A media pass or an open whiteboard keeps
 * working after the database says no, so every place that takes access away also calls something
 * here, and the jobs tick and the media server's own events compare what is really connected with
 * what the database allows. That second check does not depend on anyone remembering to call the
 * first.
 */

type AttendeeRef = { id: string; userId: string | null };

const subjectOf = (a: AttendeeRef) => a.userId ?? `guest:${a.id}`;

/** Whether this person is in one of the meeting's rooms right now. "No" when nobody can tell. */
export async function isConnected(
  meeting: { id: string; breakoutCount: number },
  attendeeId: string,
): Promise<boolean> {
  const rooms = roomService();
  if (!rooms) return false;
  return (await connectedIds(meeting)).has(attendeeId);
}

/** Everyone in a meeting now, its breakout rooms included, by the id of their place in it. */
export async function connectedIds(meeting: {
  id: string;
  breakoutCount: number;
}): Promise<Set<string>> {
  const rooms = roomService();
  if (!rooms) return new Set();
  const people = await Promise.all(
    allRooms(meeting.id, meeting.breakoutCount).map((r) =>
      rooms.listParticipants(r).catch(() => []),
    ),
  );
  return new Set(people.flat().map((p) => p.identity));
}

/** Drop one person from every room of a meeting and from its whiteboard. */
export async function disconnectAttendee(
  meeting: { id: string; breakoutCount: number },
  attendee: AttendeeRef,
) {
  const rooms = roomService();
  // Media passes made before now stop working too, where the media server supports it.
  const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000));
  await Promise.all([
    ...allRooms(meeting.id, meeting.breakoutCount).map((r) =>
      rooms?.removeParticipant(r, attendee.id, { revokeTokenTs }).catch(() => undefined),
    ),
    closeSubjectConnections(subjectOf(attendee)),
  ]);
}

/**
 * People who lost their place in a meeting (left or removed from its class, no longer invited).
 * Their admission is forgotten, so they come back only by the meeting's normal rules.
 */
export async function revokeMeetingAccess(meetingId: string, userIds: string[]) {
  if (userIds.length === 0) return;
  const prisma = db();
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { id: true, hostId: true, breakoutCount: true },
  });
  if (!meeting) return;
  const gone = await prisma.meetingAttendee.findMany({
    where: { meetingId, userId: { in: userIds, not: meeting.hostId } },
    select: { id: true, userId: true, state: true },
  });
  // "removed", "denied" and "ask" stay: a host's decision outlives an invitation. So does having
  // to ask first, or leaving a class and joining again would be a way around it.
  await prisma.meetingAttendee.updateMany({
    where: { id: { in: gone.map((a) => a.id) }, askFirst: true, state: { not: "removed" } },
    data: { state: "ask" },
  });
  await prisma.meetingAttendee.deleteMany({
    where: {
      id: { in: gone.map((a) => a.id) },
      state: { in: ["waiting", "admitted", "ended"] },
    },
  });
  // Having been there once no longer opens it.
  await prisma.meetingVisit.deleteMany({
    where: { meetingId, userId: { in: userIds, not: meeting.hostId } },
  });
  await Promise.all(gone.map((a) => disconnectAttendee(meeting, a)));
}

/**
 * Take a person out of everything they are connected to now, after staff paused the account or
 * signed it out. Returns how many calls they were in.
 */
export async function disconnectPerson(userId: string): Promise<number> {
  await closeSubjectConnections(userId);
  const rooms = roomService();
  if (!rooms) return 0;
  const live = await rooms.listRooms().catch(() => []);
  const ids = [...new Set(live.map((r) => meetingIdOfRoom(r.name)))];
  const places = await db().meetingAttendee.findMany({
    where: { userId, meetingId: { in: ids } },
    select: { id: true, userId: true, meeting: { select: { id: true, breakoutCount: true } } },
  });
  let calls = 0;
  for (const p of places) {
    const here = await Promise.all(
      allRooms(p.meeting.id, p.meeting.breakoutCount).map((r) =>
        rooms.listParticipants(r).catch(() => []),
      ),
    );
    if (!here.flat().some((x) => x.identity === p.id)) continue;
    calls++;
    await disconnectAttendee(p.meeting, p);
  }
  return calls;
}

/**
 * After devices were signed out: their whiteboards close, and a call entered with one of those
 * sign-ins ends there. What the person has open on other devices goes on.
 */
export async function dropSignedOut(userId: string) {
  const prisma = db();
  await closeSubjectConnections(userId);
  const places = await prisma.meetingAttendee.findMany({
    where: { userId, state: "admitted", sessionId: { not: null } },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: {
      id: true,
      userId: true,
      sessionId: true,
      meeting: { select: { id: true, breakoutCount: true } },
    },
  });
  const here = new Set(
    (await prisma.session.findMany({ where: { userId }, select: { id: true } })).map((s) => s.id),
  );
  for (const p of places) {
    if (here.has(p.sessionId!)) continue;
    await disconnectAttendee(p.meeting, p);
  }
}

/** People with the meeting's whiteboard open ask for access again. */
export async function closeMeetingBoards(meetingId: string) {
  const board = await db().board.findUnique({ where: { meetingId }, select: { id: true } });
  if (board) await closeBoardConnections(board.id);
}

/** Close every room of a meeting and its whiteboard: it was cancelled, archived or deleted. */
export async function closeMeeting(meeting: { id: string; breakoutCount: number }) {
  const rooms = roomService();
  await Promise.all([
    ...allRooms(meeting.id, meeting.breakoutCount).map((r) =>
      rooms?.deleteRoom(r).catch(() => undefined),
    ),
    closeMeetingBoards(meeting.id),
  ]);
}

/** How long a deleted meeting is remembered: longer than any media pass made for it lasts. */
const DELETED_MEMORY_SECONDS = 3600;
const deletedKey = (meetingId: string) => `deleted-meeting:${meetingId}`;

async function wasDeleted(meetingId: string): Promise<boolean> {
  const row = await db().rateBucket.findUnique({ where: { key: deletedKey(meetingId) } });
  return row !== null;
}

/**
 * Around deleting meetings from the database. Their rooms are closed after the delete, so nobody
 * can walk back in between, and the ids are remembered for as long as an old pass could still
 * open a room.
 */
export async function deletingMeetings<T>(
  where: Prisma.MeetingWhereInput,
  remove: () => Promise<T>,
): Promise<T> {
  const meetings = await db().meeting.findMany({
    where,
    select: { id: true },
  });
  const expiresAt = new Date(Date.now() + DELETED_MEMORY_SECONDS * 1000);
  await db().rateBucket.createMany({
    data: meetings.map((m) => ({ key: deletedKey(m.id), count: 1, expiresAt })),
    skipDuplicates: true,
  });
  const result = await remove();
  const rooms = roomService();
  if (rooms && meetings.length > 0) {
    // Someone's old meetings can number thousands: only close the ones that are open.
    const ids = new Set(meetings.map((m) => m.id));
    const live = await rooms.listRooms().catch(() => []);
    await Promise.all(
      live
        .filter((r) => ids.has(meetingIdOfRoom(r.name)))
        .map((r) => rooms.deleteRoom(r.name).catch(() => undefined)),
    );
  }
  return result;
}

/** Close the calls a person hosts, except class meetings, which belong to the class. */
export async function endHostedRooms(userId: string) {
  const rooms = roomService();
  if (!rooms) return;
  const live = await rooms.listRooms().catch(() => []);
  const ids = [...new Set(live.map((r) => meetingIdOfRoom(r.name)))];
  if (ids.length === 0) return;
  const hosted = await db().meeting.findMany({
    where: { id: { in: ids }, hostId: userId, kind: { not: "class" } },
    select: { id: true, breakoutCount: true },
  });
  await Promise.all(hosted.map(closeMeeting));
}

/**
 * Compare who is really in one media room with who may be, and remove the rest: someone removed
 * who kept their pass, someone still in after the host ended the meeting, a paused account.
 */
export async function reconcileRoom(room: string): Promise<number> {
  const rooms = roomService();
  if (!rooms) return 0;
  const meetingId = meetingIdOfRoom(room);
  const people = await rooms.listParticipants(room);
  if (people.length === 0) return 0;
  const prisma = db();
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: {
      status: true,
      closedUntil: true,
      host: { select: { status: true } },
      classroom: { select: { archivedAt: true } },
    },
  });
  if (!meeting) {
    // Deleted by us: close it. Unknown: leave it alone, because a media server can be shared, for
    // example with a test copy of Connect.
    if (!(await wasDeleted(meetingId))) return 0;
    await rooms.deleteRoom(room).catch(() => undefined);
    log("warn", "media_room_reconciled", { meeting: meetingId, removed: people.length });
    return people.length;
  }
  await sawLive(meetingId);
  const allowed = meetingIsOpen(meeting)
    ? await prisma.meetingAttendee.findMany({
        where: { meetingId, id: { in: people.map((p) => p.identity) }, state: "admitted" },
        select: { id: true, userId: true, sessionId: true },
      })
    : [];
  const signIns = allowed.map((a) => a.sessionId).filter((x): x is string => Boolean(x));
  const signedIn = new Set(
    (await prisma.session.findMany({ where: { id: { in: signIns } }, select: { id: true } })).map(
      (s) => s.id,
    ),
  );
  const paused = new Set(
    (
      await prisma.user.findMany({
        where: {
          id: { in: allowed.map((a) => a.userId).filter((x): x is string => Boolean(x)) },
          status: { not: "active" },
        },
        select: { id: true },
      })
    ).map((u) => u.id),
  );
  const ok = new Set(
    allowed
      .filter((a) => !a.userId || !paused.has(a.userId))
      .filter((a) => !a.sessionId || signedIn.has(a.sessionId))
      .map((a) => a.id),
  );
  const strangers = people.filter((p) => !ok.has(p.identity));
  await Promise.all(
    strangers.map((p) => rooms.removeParticipant(room, p.identity).catch(() => undefined)),
  );
  if (strangers.length > 0) {
    log("warn", "media_room_reconciled", { meeting: meetingId, removed: strangers.length });
  }
  return strangers.length;
}

/** Every live room, once a minute from the jobs tick. */
export async function reconcileRooms(): Promise<number> {
  const rooms = roomService();
  if (!rooms) return 0;
  let removed = 0;
  let failed = 0;
  const live = (await rooms.listRooms()).filter((r) => /^[0-9a-f-]{36}(-b\d+)?$/.test(r.name));
  // A few at a time: this also runs while a school's worth of rooms is open.
  for (let i = 0; i < live.length; i += 10) {
    const results = await Promise.allSettled(
      live.slice(i, i + 10).map((r) => reconcileRoom(r.name)),
    );
    for (const r of results) {
      if (r.status === "fulfilled") removed += r.value;
      else failed++;
    }
  }
  // Told to the jobs history, so a check that stopped working is noticed.
  if (failed > 0) throw new Error(`${failed} of ${live.length} rooms could not be checked`);
  return removed;
}
