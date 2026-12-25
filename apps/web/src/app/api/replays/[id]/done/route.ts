import { after } from "next/server";
import { json, sameOrigin } from "@/server/calls/http";
import { lessonComplete } from "@/server/replay/service";
import { getActiveSession } from "@/server/session";

/** Everything was sent. The lesson is put together after this answer; the jobs do it otherwise. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "not_found" }, 404);
  const { id } = await ctx.params;
  after(() => lessonComplete(id, session.user.id));
  return json({ ok: true });
}
