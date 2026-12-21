import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { storeFile } from "@/server/classes/service";
import { readUpload } from "@/server/classes/upload";
import { db } from "@/server/db";
import { tooMany } from "@/server/limit";
import { conversationFor, sendMessage } from "@/server/messages/service";
import { destinationFor, getSession } from "@/server/session";

/** Send a file in a direct message (COM-04), with the same checks as class uploads. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const found = await conversationFor(id, session.user.id);
  if (!found) return json({ error: "Not found." }, 404);
  if (tooMany(`dm-file:${session.user.id}`, 30, 60 * 60_000)) {
    return json({ error: "You are sending many files. Please wait a while." }, 429);
  }
  const up = await readUpload(req, session.user.id, id);
  if (up instanceof Response) return up;
  const fileId = await storeFile(session.user.id, up);
  const r = await sendMessage(id, session.user, found.other.id, { body: up.title, fileId });
  if (!r.ok) {
    await db().storedFile.delete({ where: { id: fileId } });
    return json({ error: r.reason }, 403);
  }
  await audit("file_uploaded", {
    actorId: session.user.id,
    targetId: id,
    headers: await headers(),
    meta: { bytes: up.bytes.length, mime: up.mime },
  });
  return json({ ok: true });
}
