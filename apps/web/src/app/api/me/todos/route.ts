import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { declineMyTodo, finishMyTodo } from "@/server/meetings/notebook";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const body = z.object({ id: z.uuid(), action: z.enum(["done", "undo", "decline"]) });

/** My own to-dos, from Home or from the meeting they came from. */
export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`notebook:${session.user.id}`, 240, 600)))
    return json({ error: "too_many" }, 429);
  const { id, action } = parsed.data;
  const ok =
    action === "decline"
      ? await declineMyTodo(session.user.id, id)
      : await finishMyTodo(session.user.id, id, action === "done");
  return ok ? json({ ok: true }) : json({ error: "not_found" }, 404);
}
