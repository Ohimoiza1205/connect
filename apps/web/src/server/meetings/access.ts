import "server-only";
import { normaliseEmail } from "../crypto";
import { db } from "../db";

/**
 * Load a meeting for its host or an invitee. Anyone else gets null, so pages answer "not found"
 * and never confirm that a meeting exists (SEC-10).
 */
export async function meetingForViewer(id: string, viewer: { id: string; email: string }) {
  const m = await db().meeting.findUnique({
    where: { id },
    include: {
      host: { select: { id: true, name: true, email: true } },
      invites: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!m) return null;
  const email = normaliseEmail(viewer.email);
  const isHost = m.hostId === viewer.id;
  const invited = m.invites.some((i) => i.userId === viewer.id || i.email === email);
  if (!isHost && !invited) return null;
  return { meeting: m, isHost };
}
