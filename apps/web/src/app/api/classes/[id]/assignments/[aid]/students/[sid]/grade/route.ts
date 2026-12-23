import { parseGrade } from "@/server/assignments/rules";
import { autosaveGrade, gradeDraft, submissionFor } from "@/server/assignments/service";
import { forTeacher } from "@/server/assignments/teacher-request";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { clip } from "@/server/classes/service";
import { consume } from "@/server/rate";
import { stampOf } from "@/server/stamp";

type Ctx = { params: Promise<{ id: string; aid: string; sid: string }> };

/** 10,000 characters, each at most a few bytes. */
const MAX_BYTES = 50_000;

/** The grade and feedback as they are stored now. */
export async function GET(_req: Request, ctx: Ctx) {
  const r = await forTeacher(ctx.params);
  if ("error" in r) return r.error;
  const value = gradeDraft(await submissionFor(r.assignment.id, r.sid));
  return json({ value, stamp: stampOf(value) });
}

/** Keeps a grade and feedback as a draft while the teacher writes. The student sees nothing yet. */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await forTeacher(ctx.params);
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
