import "server-only";
import { json } from "../calls/http";
import { classFor } from "../classes/service";
import { getActiveSession } from "../session";
import { assignmentInClass, isStudentOf } from "./service";

/** The assignment and student a request is about, for a teacher of the class and nobody else. */
export async function forTeacher(params: Promise<{ id: string; aid: string; sid: string }>) {
  const session = await getActiveSession();
  if (!session) return { error: json({ error: "signed_out" }, 401) };
  const { id, aid, sid } = await params;
  const view = await classFor(id, session.user.id, "grade");
  const assignment = view ? await assignmentInClass(aid, id, view.role) : null;
  if (!assignment || !(await isStudentOf(id, sid))) {
    return { error: json({ error: "not_found" }, 404) };
  }
  return { assignment, sid, userId: session.user.id };
}
