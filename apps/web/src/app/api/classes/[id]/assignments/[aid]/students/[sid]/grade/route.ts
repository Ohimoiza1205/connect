import { parseGrade } from "@/server/assignments/rules";
import { assignmentInClass, isStudentOf, saveGrade } from "@/server/assignments/service";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { classFor, clip } from "@/server/classes/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string; aid: string; sid: string }> };

/** 10,000 characters, each at most a few bytes. */
const MAX_BYTES = 50_000;

/** Keeps a grade and feedback as a draft while the teacher writes. The student sees nothing yet. */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const { id, aid, sid } = await ctx.params;
  const view = await classFor(id, session.user.id, "grade");
  const assignment = view ? await assignmentInClass(aid, id) : null;
  if (!assignment || !(await isStudentOf(id, sid))) return json({ error: "not_found" }, 404);
  const body = (await readJson(req, MAX_BYTES)) as { grade?: unknown; feedback?: unknown } | null;
  if (typeof body?.grade !== "string" || typeof body.feedback !== "string") {
    return json({ error: "bad_request" }, 400);
  }
  const g = parseGrade(body.grade, assignment.points);
  if ("error" in g) return json({ error: g.error }, 422);
  if (!(await consume(`autosave:${session.user.id}`, 600, 600))) {
    return json({ error: "too_many" }, 429);
  }
  await saveGrade(aid, sid, g.grade, clip(body.feedback, 10_000), false);
  return json({ ok: true });
}
