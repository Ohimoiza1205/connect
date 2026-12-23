import { readMarks } from "@/lib/marks";
import { draftMarks, saveMarks } from "@/server/assignments/marks";
import { forTeacher } from "@/server/assignments/teacher-request";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { consume } from "@/server/rate";
import { stampOf } from "@/server/stamp";

type Ctx = { params: Promise<{ id: string; aid: string; sid: string; iid: string }> };

/** Long lines are many numbers; this holds the most that readMarks takes. */
const MAX_BYTES = 256 * 1024;
const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s);

/** What the teachers of the class wrote on one handed-in piece of work, as it is stored now. */
export async function GET(_req: Request, ctx: Ctx) {
  const r = await forTeacher(ctx.params);
  if ("error" in r) return r.error;
  const { iid } = await ctx.params;
  const marks = isId(iid) ? await draftMarks(r.assignment.id, r.sid, iid) : null;
  if (!marks) return json({ error: "not_found" }, 404);
  return json({ value: { marks }, stamp: stampOf({ marks }) });
}

/** Keeps notes, ticks and lines while the teacher works. The student sees nothing yet. */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await forTeacher(ctx.params);
  if ("error" in r) return r.error;
  const { iid } = await ctx.params;
  if (!isId(iid)) return json({ error: "not_found" }, 404);
  const body = (await readJson(req, MAX_BYTES)) as { marks?: unknown; stamp?: unknown } | null;
  const marks = readMarks(body?.marks);
  if (!marks || typeof body?.stamp !== "string") return json({ error: "bad_request" }, 400);
  if (!(await consume(`autosave:${r.userId}`, 600, 600))) return json({ error: "too_many" }, 429);
  const done = await saveMarks(r.assignment.id, r.sid, iid, marks, body.stamp);
  if (done.result === "ok") return json({ stamp: stampOf({ marks }) });
  if (done.result === "taken_back") return json({ error: "taken_back" }, 409);
  const value = { marks: done.marks };
  return json({ error: "stale", value, stamp: stampOf(value) }, 409);
}
