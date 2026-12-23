import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CopyBoardForm,
  PrivateCommentForm,
  WorkForm,
  WorkLinkForm,
} from "@/components/classes/assignment-forms";
import { AddMaterial, FileUpload } from "@/components/classes/material-forms";
import { PrivateComments, WorkItems } from "@/components/classes/work-items";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  addAttachmentBoardAction,
  addAttachmentLinkAction,
  addWorkLinkAction,
  copyWorkBoardAction,
  newWorkBoardAction,
  privateCommentAction,
  removeAttachmentAction,
  removeWorkItemAction,
  turnInAction,
  unsubmitAction,
} from "@/server/actions/assignments";
import { dueText, gradeText, statusTone, whenText } from "@/server/assignments/format";
import {
  mayTurnIn,
  mayUnsubmit,
  workStatus,
  type SubmissionState,
} from "@/server/assignments/rules";
import {
  assignmentInClass,
  attachments,
  editable,
  nextToGrade,
  submissionFor,
  submissionsForTeacher,
} from "@/server/assignments/service";
import { copyableBoards } from "@/server/boards/service";
import { ALLOWED_TEXT, MAX_FILE_BYTES } from "@/server/classes/files";
import { classForMember } from "@/server/classes/service";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Assignment" };

const MAX_MB = MAX_FILE_BYTES / 1024 / 1024;

/** One assignment (ASG-01 to ASG-05): the teacher's view with all work, or a student's own. */
export default async function AssignmentPage({
  params,
}: {
  params: Promise<{ id: string; aid: string }>;
}) {
  const { user } = await requireActiveUser();
  const { id, aid } = await params;
  const view = await classForMember(id, user.id);
  const a = view ? await assignmentInClass(aid, id) : null;
  if (!view || !a) notFound();
  const { classroom: c, role } = view;
  const teacher = role !== "student";
  const archived = Boolean(c.archivedAt);
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const files = await attachments(a.id);

  return (
    <div className="space-y-8">
      <section aria-labelledby="a-h" className="space-y-3">
        <p className="text-sm">
          <Link href={`/classes/${c.id}/classwork`} className="text-accent hover:underline">
            Back to classwork
          </Link>
        </p>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="a-h" className="text-xl font-semibold">
              {a.title}
            </h2>
            <p className="text-text-2">
              {dueText(a.dueAt, timeZone)}. {a.points ? `${a.points} points.` : "Not graded."}{" "}
              {a.dueAt ? (a.allowLate ? "Late work accepted." : "No late work.") : ""}
            </p>
          </div>
          {teacher && !archived ? (
            <Link
              href={`/classes/${c.id}/assignments/${a.id}/edit`}
              className="text-sm text-accent hover:underline"
            >
              Edit or delete
            </Link>
          ) : null}
        </div>
        {a.instructions ? <p className="whitespace-pre-wrap">{a.instructions}</p> : null}
        <WorkItems
          items={files}
          label="Attached to this assignment"
          boardNote={teacher ? undefined : "view only"}
          remove={
            teacher && !archived
              ? (itemId) => removeAttachmentAction.bind(null, c.id, a.id, itemId)
              : undefined
          }
        />
      </section>

      {teacher ? (
        <TeacherView classId={c.id} assignment={a} archived={archived} userId={user.id} />
      ) : (
        <StudentView
          classId={c.id}
          assignment={a}
          archived={archived}
          userId={user.id}
          timeZone={timeZone}
          now={now}
        />
      )}
    </div>
  );
}

type A = NonNullable<Awaited<ReturnType<typeof assignmentInClass>>>;

async function TeacherView({
  classId,
  assignment: a,
  archived,
  userId,
}: {
  classId: string;
  assignment: A;
  archived: boolean;
  userId: string;
}) {
  const now = new Date();
  const [rows, boards] = await Promise.all([
    submissionsForTeacher(classId, a.id),
    archived
      ? []
      : db().board.findMany({
          where: { ownerId: userId, meetingId: null },
          orderBy: { updatedAt: "desc" },
          select: { id: true, title: true },
          take: 100,
        }),
  ]);
  const handedIn = rows.filter((r) => r.submission && r.submission.state !== "draft").length;
  const toGrade = nextToGrade(rows);
  const waiting = rows.filter((r) => r.submission?.state === "turned_in").length;
  return (
    <>
      {archived ? null : (
        <AddMaterial
          classId={classId}
          heading="Attach to this assignment"
          uploadUrl={`/api/classes/${classId}/assignments/${a.id}/attachments`}
          addLink={addAttachmentLinkAction.bind(null, classId, a.id)}
          addBoard={addAttachmentBoardAction.bind(null, classId, a.id)}
          boards={boards}
          allowedText={ALLOWED_TEXT}
          maxMb={MAX_MB}
        />
      )}
      <section aria-labelledby="work-h" className="space-y-2">
        <h2 id="work-h" className="text-lg font-semibold tracking-tight">
          Student work
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-text-2">
            {handedIn} of {rows.length} turned in.
          </p>
          {toGrade && !archived ? (
            <Link
              href={`/classes/${classId}/assignments/${a.id}/students/${toGrade.student.id}`}
              className={buttonVariants({ className: "h-11" })}
            >
              Grade {waiting} {waiting === 1 ? "student" : "students"}
            </Link>
          ) : null}
        </div>
        {rows.length === 0 ? (
          <p className="text-text-2">No students in this class yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border-subtle">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-text-2">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Student
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Grade
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map(({ student, submission: s }) => {
                  const status = statusTone(
                    workStatus(a, s ? { ...s, state: s.state as SubmissionState } : null, now),
                  );
                  const draftGrade = s && s.grade !== null && s.state !== "returned";
                  return (
                    <tr key={student.id}>
                      <th scope="row" className="px-4 py-2 font-normal">
                        <Link
                          href={`/classes/${classId}/assignments/${a.id}/students/${student.id}`}
                          className="font-medium hover:underline"
                        >
                          {student.name}
                        </Link>
                      </th>
                      <td className={`px-4 py-2 ${status.className}`}>{status.text}</td>
                      <td className="px-4 py-2">
                        {s ? gradeText(s.grade, a.points) : ""}
                        {draftGrade ? <span className="text-muted"> (draft)</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

async function StudentView({
  classId,
  assignment: a,
  archived,
  userId,
  timeZone,
  now,
}: {
  classId: string;
  assignment: A;
  archived: boolean;
  userId: string;
  timeZone: string;
  now: Date;
}) {
  const s = await submissionFor(a.id, userId);
  const facts = s ? { ...s, state: s.state as SubmissionState } : null;
  const status = statusTone(workStatus(a, facts, now));
  const canEdit = !archived && editable(s);
  const canTurnIn = !archived && mayTurnIn(a, now);
  const canUnsubmit = !archived && mayUnsubmit(a, facts, now);
  const items = s?.items ?? [];
  const boards = canEdit ? await copyableBoards(userId) : [];
  return (
    <>
      <section
        aria-labelledby="yw-h"
        className="space-y-4 rounded-lg border border-border-subtle p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="yw-h" className="text-lg font-semibold tracking-tight">
            Your work
          </h2>
          <span className={`text-sm font-medium ${status.className}`}>{status.text}</span>
        </div>
        {s?.turnedInAt && s.state !== "draft" ? (
          <p className="text-text-2">
            Turned in {whenText(s.turnedInAt, timeZone)}
            {s.late ? ", after the due time" : ""}.
          </p>
        ) : null}
        {s?.state === "returned" ? (
          <div className="space-y-1 rounded-md bg-surface px-3 py-2 text-sm">
            {a.points !== null ? (
              <p>
                <span className="font-medium">Grade:</span>{" "}
                {s.returnedGrade !== null ? gradeText(s.returnedGrade, a.points) : "No grade"}
              </p>
            ) : null}
            {s.returnedFeedback ? (
              <p className="whitespace-pre-wrap">
                <span className="font-medium">Feedback:</span> {s.returnedFeedback}
              </p>
            ) : null}
          </div>
        ) : null}
        <WorkItems
          items={items}
          label="Your work"
          remove={
            canEdit ? (itemId) => removeWorkItemAction.bind(null, classId, a.id, itemId) : undefined
          }
        />
        {canEdit ? (
          <details className="rounded-md border border-border-subtle p-3">
            <summary className="cursor-pointer text-sm font-medium">Add work</summary>
            <div className="mt-3 space-y-5">
              <FileUpload
                url={`/api/classes/${classId}/assignments/${a.id}/work`}
                allowedText={ALLOWED_TEXT}
                maxMb={MAX_MB}
                idPrefix="work-"
                withTitle={false}
              />
              <WorkLinkForm action={addWorkLinkAction.bind(null, classId, a.id)} />
              {boards.length > 0 ? (
                <CopyBoardForm
                  action={copyWorkBoardAction.bind(null, classId, a.id)}
                  boards={boards}
                />
              ) : null}
              <form action={newWorkBoardAction.bind(null, classId, a.id)}>
                <Button type="submit" variant="secondary">
                  New whiteboard
                </Button>
                <p className="mt-1 text-sm text-text-2">
                  Makes a board for this assignment. Your teachers can view it.
                </p>
              </form>
            </div>
          </details>
        ) : null}
        <WorkForm
          action={turnInAction.bind(null, classId, a.id)}
          text={s?.text ?? ""}
          editable={canEdit}
          mayTurnIn={canTurnIn}
          hasWork={items.length > 0 || Boolean(s?.text)}
        />
        {canEdit && !canTurnIn ? (
          <p className="text-sm text-danger">
            The due time has passed and this assignment does not take late work.
          </p>
        ) : null}
        {canUnsubmit ? (
          <form action={unsubmitAction.bind(null, classId, a.id)}>
            <Button type="submit" variant="secondary">
              Unsubmit
            </Button>
            <p className="mt-1 text-sm text-text-2">
              Unsubmit to change your work, then turn it in again.
            </p>
          </form>
        ) : null}
      </section>
      <PrivateComments comments={s?.comments ?? []} timeZone={timeZone}>
        {archived ? null : (
          <PrivateCommentForm action={privateCommentAction.bind(null, classId, a.id, userId)} />
        )}
      </PrivateComments>
    </>
  );
}
