import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { consume } from "@/server/rate";
import { addMark, changeMark, openedLesson, removeMark } from "@/server/replay/service";
import { getActiveSession } from "@/server/session";

const note = z.string().trim().max(200);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), atMs: z.number().int().min(0).max(20_000_000), note }),
  z.object({ action: z.literal("change"), id: z.uuid(), note }),
  z.object({ action: z.literal("remove"), id: z.uuid() }),
]);

/** Somebody's own marks in a lesson (D-098). Nobody else sees them. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  const lesson = session && (await openedLesson((await ctx.params).id, session.user.id));
  if (!lesson) return json({ error: "not_found" }, 404);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`replay-mark:${session.user.id}`, 60, 600)))
    return json({ error: "slow_down" }, 429);
  const what = parsed.data;
  if (what.action === "add") {
    const mark = await addMark(lesson.id, session.user.id, what.atMs, what.note);
    return mark ? json(mark) : json({ error: "full" }, 409);
  }
  if (what.action === "change") await changeMark(what.id, session.user.id, what.note);
  else await removeMark(what.id, session.user.id);
  return json({ ok: true });
}
