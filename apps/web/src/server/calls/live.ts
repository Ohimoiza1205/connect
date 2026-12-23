import "server-only";
import { closeBoardConnections, closeSubjectConnections } from "../boards/collab";
import { db } from "../db";
import { errorText, log } from "../ops/log";
import { roomService } from "./media";
import { allRooms, meetingIdOfRoom } from "./rules";

/**
 * Ending access that is already in use (SEC-02, SEC-11). A media pass or an open whiteboard keeps
 * working after the database says no, so every place that takes access away also calls something
 * here, and the jobs tick and the media server's own events compare what is really connected with
 * what the database allows. That second check does not depend on anyone remembering to call the
 * first.
 */

type AttendeeRef = { id: string; userId: string | null };

const subjectOf = (a: AttendeeRef) => a.userId ?? `guest:${a.id}`;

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
  // "removed" and "denied" stay: a host's decision outlives an invitation.
  await prisma.meetingAttendee.deleteMany({
    where: {
      id: { in: gone.map((a) => a.id) },
      state: { in: ["waiting", "admitted"] },
    },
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

/** Close every room of a meeting and its whiteboard: it was cancelled, archived or deleted. */
export async function closeMeeting(meeting: { id: string; breakoutCount: number }) {
  const rooms = roomService();
  const boards = await db().board.findMany({
    where: { meetingId: meeting.id },
    select: { id: true },
  });
  await Promise.all([
    ...allRooms(meeting.id, meeting.breakoutCount).map((r) =>
      rooms?.deleteRoom(r).catch(() => undefined),
    ),
    ...boards.map((b) => closeBoardConnections(b.id)),
  ]);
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
  // Not one of ours: a media server can be shared, for example by a test copy of Connect.
  if (!(await prisma.meeting.findUnique({ where: { id: meetingId }, select: { id: true } }))) {
    return 0;
  }
  const allowed = await prisma.meetingAttendee.findMany({
    where: {
      meetingId,
      id: { in: people.map((p) => p.identity) },
      state: "admitted",
      meeting: { status: "scheduled" },
    },
    select: { id: true, userId: true },
  });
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
  const ok = new Set(allowed.filter((a) => !a.userId || !paused.has(a.userId)).map((a) => a.id));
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
  try {
    const live = (await rooms.listRooms()).filter((r) => /^[0-9a-f-]{36}(-b\d+)?$/.test(r.name));
    // A few at a time: this also runs while a school's worth of rooms is open.
    for (let i = 0; i < live.length; i += 10) {
      const batch = live.slice(i, i + 10);
      const counts = await Promise.all(batch.map((r) => reconcileRoom(r.name).catch(() => 0)));
      removed += counts.reduce((a, b) => a + b, 0);
    }
  } catch (error) {
    log("warn", "media_reconcile_failed", { error: errorText(error) });
  }
  return removed;
}
