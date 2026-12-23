import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GradeForm, PrivateCommentForm } from "@/components/classes/assignment-forms";
import { PrivateComments, WorkItems } from "@/components/classes/work-items";
import { gradeAction, privateCommentAction } from "@/server/actions/assignments";
import { gradeText, statusTone, whenText } from "@/server/assignments/format";
import { workStatus, type SubmissionState } from "@/server/assignments/rules";
import {
  assignmentInClass,
  nextToGrade,
  submissionFor,
  submissionsForTeacher,
} from "@/server/assignments/service";
import { classForMember } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Student work" };

/** One student's work for a teacher: what they handed in, the grade and feedback (ASG-04). */
export default async function StudentWorkPage({
  params,
}: {
  params: Promise<{ id: string; aid: string; sid: string }>;
}) {
  const { user } = await requireActiveUser();
  const { id, aid, sid } = await params;
  const view = await classForMember(id, user.id);
  if (!view || view.role === "student") notFound();
  const a = await assignmentInClass(aid, id);
  if (!a) notFound();
  const rows = await submissionsForTeacher(id, aid);
  const index = rows.findIndex((r) => r.student.id === sid);
  if (index < 0) notFound();
  const student = rows[index]!.student;
  const s = await submissionFor(aid, sid);
  const archived = Boolean(view.classroom.archivedAt);
  const timeZone = user.timeZone ?? "UTC";
  const status = statusTone(
    workStatus(a, s ? { ...s, state: s.state as SubmissionState } : null, new Date()),
  );
  const prev = rows[index - 1]?.student;
  const next = rows[index + 1]?.student;
  const base = `/classes/${id}/assignments/${aid}`;
  return (
    <div className="space-y-6">
      <nav aria-label="Students" className="flex flex-wrap items-center gap-4 text-sm">
        <Link href={base} className="text-accent hover:underline">
          Back to {a.title}
        </Link>
        {prev ? (
          <Link href={`${base}/students/${prev.id}`} className="text-accent hover:underline">
            Previous student
          </Link>
        ) : null}
        {next ? (
          <Link href={`${base}/students/${next.id}`} className="text-accent hover:underline">
            Next student
          </Link>
        ) : null}
      </nav>
      <section aria-labelledby="sw-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="sw-h" className="text-xl font-semibold">
            {student.name}
          </h2>
          <span className={`text-sm font-medium ${status.className}`}>{status.text}</span>
        </div>
        {s?.turnedInAt && s.state !== "draft" ? (
          <p className="text-text-2">
            Turned in {whenText(s.turnedInAt, timeZone)}
            {s.late ? ", after the due time" : ""}.
          </p>
        ) : null}
        {s?.state === "draft" && (s.items.length > 0 || s.text) ? (
          <p className="text-text-2">Not turned in yet. You are seeing their draft.</p>
        ) : null}
        {s?.text ? (
          <div className="rounded-md border border-border-subtle px-4 py-3">
            <h3 className="text-sm font-semibold">Answer</h3>
            <p className="mt-1 whitespace-pre-wrap">{s.text}</p>
          </div>
        ) : null}
        <WorkItems
          items={s?.items ?? []}
          label="Handed-in work"
          empty={s?.text ? undefined : "Nothing attached."}
          boardNote="view only"
        />
      </section>
      <section aria-labelledby="g-h" className="space-y-3 border-t border-border-subtle pt-6">
        <h2 id="g-h" className="text-lg font-semibold tracking-tight">
          Grade
        </h2>
        {s?.state === "returned" ? (
          <p className="text-text-2">
            Returned{s.returnedAt ? ` ${whenText(s.returnedAt, timeZone)}` : ""}
            {s.returnedGrade !== null ? ` with ${gradeText(s.returnedGrade, a.points)}` : ""}.
            Changes stay a draft until you return it again.
          </p>
        ) : null}
        {archived ? (
          <p className="text-sm">
            {s?.grade !== null && s?.grade !== undefined
              ? `Grade: ${gradeText(s.grade, a.points)}`
              : "No grade."}
          </p>
        ) : (
          <GradeForm
            more={s?.state === "turned_in" && nextToGrade(rows, sid) !== null}
            action={gradeAction.bind(null, id, aid, sid)}
            points={a.points}
            grade={s?.grade !== null && s?.grade !== undefined ? String(s.grade) : ""}
            feedback={s?.feedback ?? ""}
          />
        )}
      </section>
      <PrivateComments
        comments={s?.comments ?? []}
        timeZone={timeZone}
        note={`Only ${student.name} and the teachers of this class see these.`}
      >
        {archived ? null : (
          <PrivateCommentForm action={privateCommentAction.bind(null, id, aid, sid)} />
        )}
      </PrivateComments>
    </div>
  );
}
