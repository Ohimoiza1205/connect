import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { addFileMaterial, classFor } from "@/server/classes/service";
import { noSpace, receiveUpload } from "@/server/classes/upload";
import { getActiveSession } from "@/server/session";

/** Upload a file as classwork (CLS-05, FILE-02). Teachers only, checked on the server. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const view = await classFor(id, session.user.id, "add_material");
  if (!view) return json({ error: "Not found." }, 404);
  return receiveUpload(req, session.user.id, id, async (up) => {
    const added = await addFileMaterial(
      id,
      session.user.id,
      { title: up.title, description: null },
      up,
    );
    if (!added) return noSpace();
    await audit("file_uploaded", {
      actorId: session.user.id,
      targetId: id,
      headers: await headers(),
      meta: { bytes: up.bytes.length, mime: up.mime },
    });
    return json({ ok: true });
  });
}
