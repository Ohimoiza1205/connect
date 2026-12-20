import "server-only";
import { sha256 } from "./crypto";
import { db } from "./db";

/** An undecided, unexpired guardian request for this link token, or null. */
export async function openRequest(token: string) {
  const request = await db().guardianRequest.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, name: true, email: true, status: true } } },
  });
  if (!request || request.decidedAt || request.expiresAt < new Date()) return null;
  if (request.user.status !== "pending_guardian") return null;
  return request;
}
