import "server-only";
import type { Meeting, Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { endLesson } from "../replay/live";
import { roomService } from "./media";
import { allRooms } from "./rules";

/**
 * One meeting row serves every Monday of a weekly meeting and every lesson of a class (D-056).
 * What the host decides during a call counts for that session: from the first person coming in
 * until everyone has been gone for a while.
 */

/** Longer than a media pass lasts, and than the once-a-minute check needs to notice a live call. */
export const SESSION_GAP_MS = 15 * 60_000;

/** Whether anyone is in the call. "Yes" when nobody can tell: a live session is never forgotten. */
export async function occupied(m: Pick<Meeting, "id" | "breakoutCount">): Promise<boolean> {
  const rooms = roomService();
  if (!rooms) return true;
  try {
    // The people themselves: the number in the media server's list of rooms runs behind.
    const lists = await Promise.all(
      allRooms(m.id, m.breakoutCount).map((r) =>
        rooms.listParticipants(r).catch((error: { code?: string; status?: number }) => {
          // Some media servers answer that an empty room does not exist.
          if (error.code === "not_found" || error.status === 404) return [];
          throw error;
        }),
      ),
    );
    return lists.some((people) => people.length > 0);
  } catch {
    return true;
  }
}

/** The call is going on. Kept to one write a minute for each meeting. */
export async function sawLive(meetingId: string, now = new Date()) {
  await db().meeting.updateMany({
    where: {
      id: meetingId,
      OR: [{ seenLiveAt: null }, { seenLiveAt: { lt: new Date(now.getTime() - 60_000) } }],
    },
    data: { seenLiveAt: now },
  });
}

/**
 * Everything that belongs to one session and not to the meeting. lastLive: when someone was last
 * known to be there. What people may look back at, the date of a past meeting and how long it is
 * kept all go by when they were there, not by when this happened to run.
 */
export async function closeSession(
  tx: Prisma.TransactionClient,
  meetingId: string,
  lastLive: Date | null,
) {
  await tx.meetingAttendee.updateMany({
    where: {
      meetingId,
      OR: [{ state: "removed" }, { askFirst: true, state: { in: ["waiting", "denied"] } }],
    },
    data: {
      state: "ask",
      askFirst: true,
      breakout: null,
      talkAllowed: false,
      drawAllowed: false,
      handAt: null,
    },
  });
  // People with an account keep a record that they were there; everyone else is forgotten.
  await tx.$executeRaw`
    UPDATE meeting_attendee
    SET state = 'ended', breakout = NULL, "talkAllowed" = false, "drawAllowed" = false, "handAt" = NULL,
        "updatedAt" = COALESCE(${lastLive}::timestamp, "updatedAt")
    WHERE "meetingId" = ${meetingId} AND state = 'admitted' AND "userId" IS NOT NULL`;
  // Someone who only knocked this time keeps the days they were here before, up to the last one.
  await tx.$executeRaw`
    UPDATE meeting_attendee a
    SET state = 'ended', breakout = NULL, "talkAllowed" = false, "drawAllowed" = false, "handAt" = NULL,
        "updatedAt" = LEAST(a."updatedAt", v.last + interval '1 day')
    FROM (
      SELECT "userId", max(day)::timestamp AS last
      FROM meeting_visit WHERE "meetingId" = ${meetingId} GROUP BY "userId"
    ) v
    WHERE a."meetingId" = ${meetingId} AND a."userId" = v."userId"
      AND a.state IN ('waiting', 'denied')`;
  await tx.meetingAttendee.deleteMany({
    where: { meetingId, state: { in: ["waiting", "admitted", "denied"] } },
  });
  await tx.meetingRecording.updateMany({
    where: { meetingId, endedAt: null },
    data: { endedAt: new Date() },
  });
  await endLesson(tx, meetingId);
  // Nobody can answer a poll of a call that is over.
  await tx.meetingPoll.updateMany({
    where: { meetingId, state: "open" },
    data: { state: "closed" },
  });
  await tx.meeting.update({
    where: { id: meetingId },
    data: {
      timerEndsAt: null,
      timerSeconds: null,
      locked: false,
      breakoutCount: 0,
      breakoutEndsAt: null,
      recordingSince: null,
      recordingBy: null,
    },
  });
}

/**
 * Called before someone comes in. Starts a new session when the last one is over, and says whether
 * it did: the caller then looks at the meeting again. Two people arriving together: the second
 * waits for the first one's transaction, and finds that it is done.
 */
export async function startSessionIfOver(
  m: Pick<Meeting, "id" | "kind" | "breakoutCount" | "seenLiveAt">,
  now = new Date(),
): Promise<boolean> {
  // A call between two people is never used again.
  if (m.kind === "call") return false;
  const cutoff = new Date(now.getTime() - SESSION_GAP_MS);
  if (m.seenLiveAt && m.seenLiveAt > cutoff) return false;
  if (await occupied(m)) {
    await sawLive(m.id, now);
    return false;
  }
  await db().$transaction(async (tx) => {
    const mine = await tx.meeting.updateMany({
      where: { id: m.id, OR: [{ seenLiveAt: null }, { seenLiveAt: { lte: cutoff } }] },
      data: { seenLiveAt: now },
    });
    if (mine.count === 1) await closeSession(tx, m.id, m.seenLiveAt);
  });
  return true;
}
