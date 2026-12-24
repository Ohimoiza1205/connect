import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { storeFile } from "@/server/classes/service";
import { noSpace, receiveUpload, type CheckedUpload } from "@/server/classes/upload";
import { db } from "@/server/db";
import { VOICE_WORDS, clampSeconds } from "@/lib/voice";
import { consume } from "@/server/rate";
import { conversationFor, sendMessage } from "@/server/messages/service";
import { getActiveSession } from "@/server/session";

/**
 * Send a file in a direct message (COM-04), with the same checks as class uploads. With
 * ?voice=1 it is a voice message, recorded on the page (D-083).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const found = await conversationFor(id, session.user.id);
  if (!found) return json({ error: "Not found." }, 404);
  if (!(await consume(`dm-file:${session.user.id}`, 30, 3600))) {
    return json({ error: "You are sending many files. Please wait a while." }, 429);
  }
  const voice = new URL(req.url).searchParams.get("voice") === "1";
  const keep = async (up: CheckedUpload) => {
    const replyTo = up.form.get("replyTo");
    const seconds = Number(up.form.get("seconds"));
    const fileId = await storeFile(session.user.id, up);
    if (!fileId) return noSpace();
    const r = await sendMessage(id, session.user, found.other.id, {
      body: voice ? VOICE_WORDS : up.title,
      fileId,
      replyToId: typeof replyTo === "string" ? replyTo : null,
      voiceSeconds: voice ? clampSeconds(seconds) : undefined,
    });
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
  };
  return receiveUpload(req, session.user.id, id, keep, voice ? "voice" : "file");
}
