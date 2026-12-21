import { headers } from "next/headers";
import { addAttachment, assignmentInClass } from "@/server/assignments/service";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { classFor, storeFile } from "@/server/classes/service";
import { readUpload } from "@/server/classes/upload";
import { destinationFor, getSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string; aid: string }> };

/** Attach a file to an assignment (ASG-01). Teachers only, checked on the server. */
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ error: "forbidden" }, 403);
  const { id, aid } = await ctx.params;
  const view = await classFor(id, session.user.id, "create_assignment");
  const assignment = view ? await assignmentInClass(aid, id) : null;
  if (!assignment) return json({ error: "Not found." }, 404);
  const up = await readUpload(req, session.user.id, id);
  if (up instanceof Response) return up;
  const fileId = await storeFile(session.user.id, up);
  await addAttachment(aid, { kind: "file", title: up.title ?? up.name, fileId });
  await audit("file_uploaded", {
    actorId: session.user.id,
    targetId: id,
    headers: await headers(),
    meta: { bytes: up.bytes.length, mime: up.mime },
  });
  return json({ ok: true });
}
