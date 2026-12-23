import { parseGrade } from "@/server/assignments/rules";
import {
  assignmentInClass,
  autosaveGrade,
  gradeDraft,
  isStudentOf,
  submissionFor,
} from "@/server/assignments/service";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { classFor, clip } from "@/server/classes/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";
import { stampOf } from "@/server/stamp";

type Ctx = { params: Promise<{ id: string; aid: string; sid: string }> };

/** 10,000 characters, each at most a few bytes. */
const MAX_BYTES = 50_000;

/** The assignment and student, for a teacher of the class. */
async function forTeacher(ctx: Ctx) {
  const session = await getActiveSession();
  if (!session) return { error: json({ error: "signed_out" }, 401) };
  const { id, aid, sid } = await ctx.params;
  const view = await classFor(id, session.user.id, "grade");
  const assignment = view ? await assignmentInClass(aid, id, view.role) : null;
  if (!assignment || !(await isStudentOf(id, sid))) {
    return { error: json({ error: "not_found" }, 404) };
  }
  return { assignment, sid, userId: session.user.id };
}

/** The grade and feedback as they are stored now. */
export async function GET(_req: Request, ctx: Ctx) {
  const r = await forTeacher(ctx);
  if ("error" in r) return r.error;
  const value = gradeDraft(await submissionFor(r.assignment.id, r.sid));
  return json({ value, stamp: stampOf(value) });
}

/** Keeps a grade and feedback as a draft while the teacher writes. The student sees nothing yet. */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await forTeacher(ctx);
  if ("error" in r) return r.error;
  const body = (await readJson(req, MAX_BYTES)) as {
    grade?: unknown;
    feedback?: unknown;
    stamp?: unknown;
  } | null;
  if (
    typeof body?.grade !== "string" ||
    typeof body.feedback !== "string" ||
    typeof body.stamp !== "string"
  ) {
    return json({ error: "bad_request" }, 400);
  }
  if (!(await consume(`autosave:${r.userId}`, 600, 600))) return json({ error: "too_many" }, 429);
  const g = parseGrade(body.grade, r.assignment.points);
  const done = await autosaveGrade(
    r.assignment.id,
    r.sid,
    { grade: "error" in g ? undefined : g.grade, feedback: clip(body.feedback, 10_000) ?? "" },
    body.stamp,
  );
  const stamp = stampOf(done.value);
  if (!done.saved) return json({ error: "stale", value: done.value, stamp }, 409);
  return "error" in g ? json({ error: g.error, stamp }, 422) : json({ stamp });
}
