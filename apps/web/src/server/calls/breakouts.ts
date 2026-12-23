import "server-only";
import type { Meeting } from "@/generated/prisma/client";
import { db } from "../db";
import { roomService, serverMessage } from "./media";
import {
  MAX_BREAKOUTS,
  MAX_BREAKOUT_MINUTES,
  allRooms,
  assignRooms,
  currentBreakout,
  effectiveRole,
  isModerator,
  roomName,
} from "./rules";

/**
 * Breakout rooms (HOST-06, D-034). Each room is its own LiveKit room named after the meeting.
 * The database says who belongs where; moving someone saves their room and then tells their
 * call screen to reconnect, which asks /enter again and gets a pass for the new room. People
 * who join while rooms are open start in the main room, and the host can move them.
 */

type MeetingForRoles = Meeting & {
  classroom?: { members: { userId: string; role: string }[] } | null;
};

/** What the host's Breakout rooms panel shows. Only the call's own metadata. */
export async function breakoutStatus(meeting: MeetingForRoles) {
  const people = await db().meetingAttendee.findMany({
    where: { meetingId: meeting.id, state: "admitted" },
    orderBy: { createdAt: "asc" },
    select: { id: true, displayName: true, role: true, userId: true, breakout: true },
  });
  const rooms = roomService();
  // Only people actually connected to some room count as "in the call".
  const online = new Set<string>();
  if (rooms) {
    const lists = await Promise.all(
      allRooms(meeting.id, meeting.breakoutCount).map((r) =>
        rooms.listParticipants(r).catch(() => []),
      ),
    );
    for (const list of lists) for (const p of list) online.add(p.identity);
  }
  return {
    count: meeting.breakoutCount,
    endsAt: meeting.breakoutCount > 0 ? (meeting.breakoutEndsAt?.toISOString() ?? null) : null,
    people: people
      .filter((p) => online.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.displayName + (p.userId ? "" : " (Guest)"),
        role: effectiveRole(meeting, p) as string,
        room: currentBreakout(meeting, p),
      })),
  };
}

async function tellToMove(meeting: Meeting, moves: { id: string; from: number | null }[]) {
  const rooms = roomService();
  if (!rooms) return;
  const byRoom = new Map<string, string[]>();
  for (const m of moves) {
    const room = roomName(meeting.id, m.from);
    byRoom.set(room, [...(byRoom.get(room) ?? []), m.id]);
  }
  await Promise.all(
    [...byRoom].map(([room, ids]) => serverMessage(rooms, room, { t: "move" }, ids)),
  );
}

/**
 * Open `count` rooms. With "auto", everyone in the main room except hosts and co-hosts is spread
 * evenly over them; with "manual", everyone stays until the host moves them.
 */
export async function openBreakouts(
  meeting: MeetingForRoles,
  opts: { count: number; minutes: number | null; assign: "auto" | "manual" },
) {
  const count = Math.min(Math.max(1, Math.floor(opts.count)), MAX_BREAKOUTS);
  const minutes = opts.minutes
    ? Math.min(Math.max(1, Math.floor(opts.minutes)), MAX_BREAKOUT_MINUTES)
    : null;
  const prisma = db();
  const saved = await prisma.meeting.update({
    where: { id: meeting.id },
    data: {
      breakoutCount: count,
      breakoutEndsAt: minutes ? new Date(Date.now() + minutes * 60_000) : null,
    },
  });
  const updated = { ...saved, classroom: meeting.classroom };
  if (opts.assign === "manual") return updated;
  const status = await breakoutStatus(updated);
  const movable = status.people.filter((p) => !isModerator(p.role) && p.room === null);
  const plan = assignRooms(
    movable.map((p) => p.id),
    count,
  );
  await Promise.all(
    [...plan].map(([id, room]) =>
      prisma.meetingAttendee.update({ where: { id }, data: { breakout: room, handAt: null } }),
    ),
  );
  await tellToMove(
    updated,
    movable.map((p) => ({ id: p.id, from: null })),
  );
  return updated;
}

/** Move one person (or a host joining a room themselves) to a room, or back to the main room. */
export async function moveToRoom(meeting: Meeting, attendeeId: string, to: number | null) {
  if (meeting.breakoutCount <= 0) return false;
  if (to !== null && (to < 1 || to > meeting.breakoutCount)) return false;
  const prisma = db();
  const a = await prisma.meetingAttendee.findFirst({
    where: { id: attendeeId, meetingId: meeting.id, state: "admitted" },
  });
  if (!a) return false;
  const from = currentBreakout(meeting, a);
  if (from === to) return true;
  await prisma.meetingAttendee.update({
    where: { id: a.id },
    data: { breakout: to, handAt: null },
  });
  await tellToMove(meeting, [{ id: a.id, from }]);
  return true;
}

/** Close every room: everyone goes back to the main room. */
export async function closeBreakouts(meeting: MeetingForRoles) {
  if (meeting.breakoutCount <= 0) return;
  const prisma = db();
  await prisma.meeting.update({
    where: { id: meeting.id },
    data: { breakoutCount: 0, breakoutEndsAt: null },
  });
  await prisma.meetingAttendee.updateMany({
    where: { meetingId: meeting.id, breakout: { not: null } },
    data: { breakout: null, handAt: null },
  });
  const rooms = roomService();
  if (!rooms) return;
  // Everyone in a breakout room reconnects to the main room.
  await Promise.all(
    allRooms(meeting.id, meeting.breakoutCount)
      .slice(1)
      .map((r) => serverMessage(rooms, r, { t: "move", closed: true })),
  );
}

/** A short message from the host to every room ("Five minutes left"). */
export async function broadcast(meeting: Meeting, from: string, text: string) {
  const rooms = roomService();
  const clean = text.trim().slice(0, 300);
  if (!rooms || !clean) return false;
  await Promise.all(
    allRooms(meeting.id, meeting.breakoutCount).map((r) =>
      serverMessage(rooms, r, { t: "notice", from, text: clean }),
    ),
  );
  return true;
}

/** Close rooms whose timer ran out (called by the jobs tick every minute). */
export async function closeExpiredBreakouts(now = new Date()) {
  const due = await db().meeting.findMany({
    where: { breakoutCount: { gt: 0 }, breakoutEndsAt: { lte: now } },
    take: 100,
  });
  for (const m of due) await closeBreakouts(m);
  return due.length;
}

/** Tells every host and co-host, in whichever room they are, about a hand in a breakout room. */
export async function handFromRoom(
  meeting: MeetingForRoles,
  attendee: {
    id: string;
    displayName: string;
    userId: string | null;
    role: string;
    breakout: number | null;
  },
  up: boolean,
) {
  const rooms = roomService();
  const from = currentBreakout(meeting, attendee);
  if (!rooms || from === null) return false;
  await db().meetingAttendee.update({
    where: { id: attendee.id },
    data: { handAt: up ? new Date() : null },
  });
  const name = attendee.displayName + (attendee.userId ? "" : " (Guest)");
  const hosts = (
    await db().meetingAttendee.findMany({
      where: {
        meetingId: meeting.id,
        state: "admitted",
        OR: [{ role: { in: ["host", "cohost"] } }, { userId: { not: null } }],
      },
      select: { id: true, userId: true, role: true, breakout: true },
    })
  ).filter((a) => isModerator(effectiveRole(meeting, a)));
  await Promise.all(
    allRooms(meeting.id, meeting.breakoutCount).map((room, i) => {
      const there = hosts.filter((h) => (currentBreakout(meeting, h) ?? 0) === i).map((h) => h.id);
      // Whoever is in the same room already sees the hand.
      if (there.length === 0 || i === from) return null;
      const message = { t: "hand", id: attendee.id, name, room: from, up };
      return serverMessage(rooms, room, message, there);
    }),
  );
  return true;
}

/** Hands that are up in breakout rooms, in the order they went up. */
export async function handsInRooms(meeting: Meeting) {
  if (meeting.breakoutCount <= 0) return [];
  const rows = await db().meetingAttendee.findMany({
    where: { meetingId: meeting.id, state: "admitted", handAt: { not: null } },
    orderBy: { handAt: "asc" },
    take: 50,
    select: { id: true, displayName: true, userId: true, role: true, breakout: true },
  });
  return rows.flatMap((a) => {
    const room = currentBreakout(meeting, a);
    return room === null
      ? []
      : [{ id: a.id, name: a.displayName + (a.userId ? "" : " (Guest)"), room }];
  });
}

/** A host dealt with a hand in a breakout room: it goes down for the person too. */
export async function lowerRoomHand(meeting: Meeting, attendeeId: string) {
  const a = await db().meetingAttendee.findFirst({
    where: { id: attendeeId, meetingId: meeting.id, handAt: { not: null } },
  });
  const from = a ? currentBreakout(meeting, a) : null;
  if (!a || from === null) return false;
  await db().meetingAttendee.update({ where: { id: a.id }, data: { handAt: null } });
  const rooms = roomService();
  if (rooms) await serverMessage(rooms, roomName(meeting.id, from), { t: "lower" }, [a.id]);
  return true;
}
