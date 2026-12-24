import { savePart } from "@/server/assignments/service";
import { forTeacher } from "@/server/assignments/teacher-request";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { consume } from "@/server/rate";

/** Points for one question of a quiz, or the level of one row of the grading table (D-083). */
export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string; aid: string; sid: string }> },
) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await forTeacher(ctx.params);
  if ("error" in r) return r.error;
  const body = (await readJson(req, 1000)) as { id?: unknown; value?: unknown } | null;
  if (typeof body?.id !== "string" || !(body.value === null || typeof body.value === "number"))
    return json({ error: "bad_request" }, 400);
  if (!(await consume(`autosave:${r.userId}`, 600, 600))) return json({ error: "too_many" }, 429);
  const done = await savePart(r.assignment, r.sid, body.id, body.value);
  return done ? json(done) : json({ error: "bad_request" }, 422);
}
