import "server-only";
import { normaliseEmail } from "../crypto";
import { isKeptOut } from "../calls/steps";
import { db } from "../db";
import { blockBetween } from "../messages/service";

/** Not a meeting of someone this person blocked. A class's meeting belongs to the class (D-063). */
export function notFromBlocked(userId: string) {
  return {
    OR: [{ classroom: { isNot: null } }, { host: { blockedBy: { none: { blockerId: userId } } } }],
  };
}

/**
 * Load a meeting for its host, an invitee, a member of the class it belongs to or someone who was
 * in it. Anyone else gets null, so pages answer "not found" and never confirm that a meeting
 * exists (SEC-10).
 */
export async function meetingForViewer(id: string, viewer: { id: string; email: string }) {
  const m = await db().meeting.findUnique({
    where: { id },
    include: {
      host: { select: { id: true, name: true, email: true } },
      changes: { orderBy: { day: "asc" } },
      classroom: {
        select: {
          members: { where: { userId: viewer.id, state: "active" }, select: { id: true } },
        },
      },
      invites: { orderBy: { createdAt: "asc" }, include: { absences: true } },
      attendees: { where: { userId: viewer.id }, select: { state: true, askFirst: true } },
      visits: {
        where: { userId: viewer.id },
        select: { day: true },
        orderBy: { day: "desc" },
        take: 1,
      },
      board: { select: { id: true, editedAt: true } },
    },
  });
  if (!m) return null;
  const email = normaliseEmail(viewer.email);
  const isHost = m.hostId === viewer.id;
  const invited = m.invites.some((i) => i.userId === viewer.id || i.email === email);
  const inClass = Boolean(m.classroom?.members.length);
  // A host's decision outlives an invitation.
  if (!isHost && m.attendees.some(isKeptOut)) return null;
  // Someone who was let into the call may look back at it. A class meeting belongs to the class:
  // people who left it see nothing of it.
  const wasThere = !m.classroom && m.visits.length > 0;
  if (!isHost && !m.classroom && (await blockBetween(m.hostId, viewer.id))) return null;
  if (!isHost && !invited && !inClass && !wasThere) return null;
  return { meeting: m, isHost };
}
