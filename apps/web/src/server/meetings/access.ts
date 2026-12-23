import "server-only";
import { normaliseEmail } from "../crypto";
import { db } from "../db";

/**
 * Load a meeting for its host, an invitee or a member of the class it belongs to. Anyone else gets null, so pages answer "not found"
 * and never confirm that a meeting exists (SEC-10).
 */
export async function meetingForViewer(id: string, viewer: { id: string; email: string }) {
  const m = await db().meeting.findUnique({
    where: { id },
    include: {
      host: { select: { id: true, name: true, email: true } },
      classroom: {
        select: {
          members: { where: { userId: viewer.id, state: "active" }, select: { id: true } },
        },
      },
      invites: { orderBy: { createdAt: "asc" } },
      attendees: { where: { userId: viewer.id }, select: { state: true } },
      board: { select: { id: true, editedAt: true } },
    },
  });
  if (!m) return null;
  const email = normaliseEmail(viewer.email);
  const isHost = m.hostId === viewer.id;
  const invited = m.invites.some((i) => i.userId === viewer.id || i.email === email);
  const inClass = Boolean(m.classroom?.members.length);
  // Someone who was let into the call may look back at it, but not once they were put out.
  const wasThere = m.attendees.some((a) => a.state === "admitted" || a.state === "ended");
  if (!isHost && !invited && !inClass && !wasThere) return null;
  return { meeting: m, isHost };
}
