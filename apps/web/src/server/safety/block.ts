import "server-only";
import { closeSubjectConnections } from "../boards/collab";
import { endMeeting } from "../calls/attendees";
import { db } from "../db";
import { setBlocked } from "../messages/service";

/**
 * Blocking someone, or taking it back (COM-05, D-063). A block ends private contact: messages,
 * calls, invitations and whiteboards the two share by link or by name. It removes nobody from a
 * class or a group meeting: a student could otherwise shut out a teacher, or a bully a classmate.
 */
export async function blockPerson(blockerId: string, blockedId: string, blocked: boolean) {
  if (blockerId === blockedId) return;
  await setBlocked(blockerId, blockedId, blocked);
  if (!blocked) return;
  // Their calls with each other, also one that both left without hanging up: its link still worked.
  const calls = await db().directCall.findMany({
    where: {
      OR: [
        { callerId: blockerId, calleeId: blockedId },
        { callerId: blockedId, calleeId: blockerId },
      ],
      state: { in: ["ringing", "accepted"] },
    },
    select: { id: true, meetingId: true },
  });
  await db().directCall.updateMany({
    where: { id: { in: calls.map((c) => c.id) }, state: "ringing" },
    data: { state: "cancelled" },
  });
  const open = await db().meeting.findMany({
    where: { id: { in: calls.map((c) => c.meetingId) }, status: { not: "ended" } },
  });
  for (const m of open) await endMeeting(m);
  // Whiteboards ask again, and the answer is now another one for what the two shared.
  await Promise.all([closeSubjectConnections(blockerId), closeSubjectConnections(blockedId)]);
}
