import { headers } from "next/headers";
import {
  addWorkItem,
  assignmentInClass,
  editable,
  submissionFor,
} from "@/server/assignments/service";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { classFor, storeFile } from "@/server/classes/service";
import { noSpace, receiveUpload } from "@/server/classes/upload";
import { db } from "@/server/db";
import { getActiveSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string; aid: string }> };

/** A student adds a file to their own work (ASG-02). Only while the work is not handed in. */
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const { id, aid } = await ctx.params;
  const view = await classFor(id, session.user.id, "submit_work");
  const assignment = view ? await assignmentInClass(aid, id) : null;
  if (!assignment) return json({ error: "Not found." }, 404);
  if (!editable(await submissionFor(aid, session.user.id))) {
    return json({ error: "Unsubmit first to change your work." }, 409);
  }
  return receiveUpload(req, session.user.id, id, async (up) => {
    const fileId = await storeFile(session.user.id, up);
    if (!fileId) return noSpace();
    const ok = await addWorkItem(aid, session.user.id, {
      kind: "file",
      title: up.title ?? up.name,
      fileId,
    });
    if (!ok) {
      await db().storedFile.delete({ where: { id: fileId } });
      return json({ error: "You can add up to 20 items, and only before you turn in." }, 409);
    }
    await audit("file_uploaded", {
      actorId: session.user.id,
      targetId: id,
      headers: await headers(),
      meta: { bytes: up.bytes.length, mime: up.mime },
    });
    return json({ ok: true });
  });
}
