import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { addFileMaterial, classFor } from "@/server/classes/service";
import { readUpload } from "@/server/classes/upload";
import { destinationFor, getSession } from "@/server/session";

/** Upload a file as classwork (CLS-05, FILE-02). Teachers only, checked on the server. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const view = await classFor(id, session.user.id, "add_material");
  if (!view) return json({ error: "Not found." }, 404);
  const up = await readUpload(req, session.user.id, id);
  if (up instanceof Response) return up;
  await addFileMaterial(id, session.user.id, { title: up.title, description: null }, up);
  await audit("file_uploaded", {
    actorId: session.user.id,
    targetId: id,
    headers: await headers(),
    meta: { bytes: up.bytes.length, mime: up.mime },
  });
  return json({ ok: true });
}
