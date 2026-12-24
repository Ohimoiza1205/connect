import { cleanAnswers, quizOf } from "@/lib/quiz";
import { assignmentInClass, autosaveAnswers, submissionFor } from "@/server/assignments/service";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { classFor } from "@/server/classes/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";
import { stampOf } from "@/server/stamp";

type Ctx = { params: Promise<{ id: string; aid: string }> };

const MAX_BYTES = 1_000_000;

/** The quiz, for a student who may answer it. Signed out is its own answer: see lib/draft. */
async function forStudent(ctx: Ctx) {
  const session = await getActiveSession();
  if (!session) return { error: json({ error: "signed_out" }, 401) };
  const { id, aid } = await ctx.params;
  const view = await classFor(id, session.user.id, "submit_work");
  const assignment = view ? await assignmentInClass(aid, id, view.role) : null;
  const quiz = quizOf(assignment?.quiz);
  if (!assignment || !quiz) return { error: json({ error: "not_found" }, 404) };
  return { assignment, quiz, userId: session.user.id };
}

/** My answers as they are stored now. Never whether they are right. */
export async function GET(_req: Request, ctx: Ctx) {
  const r = await forStudent(ctx);
  if ("error" in r) return r.error;
  const s = await submissionFor(r.assignment.id, r.userId);
  const value = { answers: cleanAnswers(r.quiz, s?.answers) };
  return json({ value, stamp: stampOf(value) });
}

/** Saves answers while the student is still working on the quiz (D-083). */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await forStudent(ctx);
  if ("error" in r) return r.error;
  const body = (await readJson(req, MAX_BYTES)) as { answers?: unknown; stamp?: unknown } | null;
  if (!body?.answers || typeof body.answers !== "object" || typeof body.stamp !== "string")
    return json({ error: "bad_request" }, 400);
  if (!(await consume(`autosave:${r.userId}`, 600, 600))) return json({ error: "too_many" }, 429);
  const done = await autosaveAnswers(r.assignment, r.userId, body.answers, body.stamp);
  if (done === "turned_in") return json({ error: "turned_in" }, 409);
  if ("saved" in done) return json({ stamp: stampOf({ answers: done.saved }) });
  return json({ error: "stale", value: done.value, stamp: stampOf(done.value) }, 409);
}
