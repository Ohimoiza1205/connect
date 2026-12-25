import { SteadyForm } from "@/components/ui/steady-form";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/app/avatar";
import { QuizForm } from "@/components/classes/quiz-form";
import { QuizResult, RubricTable } from "@/components/classes/quiz-result";
import { asked, cleanAnswers, isRight, quizOf } from "@/lib/quiz";
import { rubricOf } from "@/lib/rubric";
import {
  AssignForm,
  CopyAssignmentForm,
  PrivateCommentForm,
  RemindForm,
} from "@/components/classes/assignment-forms";
import { AddWork, AnswerForm } from "@/components/classes/student-work";
import { AddMaterial } from "@/components/classes/material-forms";
import { ReadWork } from "@/components/classes/marked-work";
import { countNotes, notesOf } from "@/lib/marks";
import { pieceOf } from "@/lib/piece";
import { WriteOnCopy } from "@/components/classes/write-on-copy";
import { PrivateComments, WorkItems, type WorkItem } from "@/components/classes/work-items";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  addAttachmentBoardAction,
  addAttachmentLinkAction,
  addWorkLinkAction,
  assignAction,
  assignLaterAction,
  copyAssignmentAction,
  newAttachmentBoardAction,
  copyWorkBoardAction,
  newWorkBoardAction,
  privateCommentAction,
  remindMissingAction,
  removeAttachmentAction,
  removeWorkItemAction,
  turnInAction,
  unsubmitAction,
  writeOnCopyAction,
} from "@/server/actions/assignments";
import { dueText, gradeText, statusTone, whenText } from "@/server/assignments/format";
import {
  groupOf,
  isDraftGrade,
  mayTurnIn,
  mayUnsubmit,
  workStatus,
  type SubmissionState,
} from "@/server/assignments/rules";
import {
  assignmentInClass,
  attachments,
  editable,
  mayRetake,
  partsOf,
  quizAnswers,
  nextToGrade,
  submissionFor,
  submissionsForTeacher,
} from "@/server/assignments/service";
import { returnedMarks } from "@/server/assignments/marks";
import { copyableBoards, worksheetCopyId } from "@/server/boards/service";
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
  const a = view ? await assignmentInClass(aid, id, view.role) : null;
  if (!view || !a) notFound();
  const { classroom: c, role } = view;
  const teacher = role !== "student";
  const archived = Boolean(c.archivedAt);
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const files = await attachments(a.id);
  const rubric = rubricOf(a.rubric);

  const intro = (extra?: (item: WorkItem) => React.ReactNode) => (
    <section aria-labelledby="a-h" className="space-y-4">
      <div>
        <h2 id="a-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
          {a.title}
        </h2>
        <p className="mt-1 text-text-2">
          {dueText(a.dueAt, timeZone)}. {a.points ? `${a.points} points.` : "Not graded."}{" "}
          {a.dueAt && (teacher || !a.allowLate)
            ? a.allowLate
              ? "Late work accepted."
              : "No late work."
            : ""}
        </p>
        {teacher && !archived ? (
          <Link
            href={`/classes/${c.id}/assignments/${a.id}/edit`}
            className="mt-1 inline-flex min-h-6 items-center font-medium text-accent hover:underline"
          >
            Edit or delete
          </Link>
        ) : null}
      </div>
      {a.instructions ? <p className="max-w-[70ch] whitespace-pre-wrap">{a.instructions}</p> : null}
      <WorkItems
        items={files}
        label="Attached to this assignment"
        boardNote={teacher || extra ? undefined : "view only"}
        extra={extra}
        remove={
          teacher && !archived
            ? (itemId) => removeAttachmentAction.bind(null, c.id, a.id, itemId)
            : undefined
        }
      />
      {rubric && (teacher || extra) ? (
        <details open={!teacher}>
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium">What counts</summary>
          <RubricTable rubric={rubric} />
        </details>
      ) : null}
    </section>
  );
  return teacher ? (
    <div className="space-y-8">
      {a.publishedAt || archived ? null : (
        <AssignForm
          action={assignAction.bind(null, c.id, a.id)}
          schedule={assignLaterAction.bind(null, c.id, a.id)}
          at={a.publishAt ? whenText(a.publishAt, timeZone) : null}
        />
      )}
      {intro()}
      <TeacherView classId={c.id} assignment={a} archived={archived} userId={user.id} />
    </div>
  ) : (
    <StudentView
      classId={c.id}
      assignment={a}
      archived={archived}
      userId={user.id}
      timeZone={timeZone}
      now={now}
      intro={intro}
    />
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
  const quiz = quizOf(a.quiz);
  const [rows, boards, given, classes] = await Promise.all([
    submissionsForTeacher(classId, a.id),
    archived
      ? []
      : db().board.findMany({
          where: { ownerId: userId, meetingId: null },
          orderBy: { updatedAt: "desc" },
          select: { id: true, title: true },
          take: 100,
        }),
    quiz && a.publishedAt ? quizAnswers(a) : [],
    archived
      ? []
      : db().classroom.findMany({
          where: {
            archivedAt: null,
            id: { not: classId },
            members: { some: { userId, role: { not: "student" }, state: "active" } },
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
          take: 100,
        }),
  ]);
  const toGrade = nextToGrade(rows);
  const base = `/classes/${classId}/assignments/${a.id}`;
  const sorted = rows.map((r) => {
    const s = r.submission;
    const status = workStatus(a, s ? { ...s, state: s.state as SubmissionState } : null, now);
    return { ...r, status, group: groupOf(status) };
  });
  const waiting = sorted.filter((r) => r.group === "to_grade").length;
  const handedIn = sorted.filter((r) => r.submission && r.submission.state !== "draft").length;
  return (
    <>
      {archived ? null : (
        <AddMaterial
          classId={classId}
          heading="Attach to this assignment"
          uploadUrl={`/api/classes/${classId}/assignments/${a.id}/attachments`}
          addLink={addAttachmentLinkAction.bind(null, classId, a.id)}
          addBoard={addAttachmentBoardAction.bind(null, classId, a.id)}
          newBoard={newAttachmentBoardAction.bind(null, classId, a.id)}
          boards={boards}
          allowedText={ALLOWED_TEXT}
          maxMb={MAX_MB}
        />
      )}
      {!a.publishedAt ? null : (
        <section aria-labelledby="work-h" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="work-h" className="text-lg font-semibold tracking-tight">
                Student work
              </h2>
              <p className="text-text-2">
                {rows.length === 0
                  ? "No students in this class yet."
                  : `${handedIn} of ${rows.length} turned in.`}
                {handedIn > 0 && waiting === 0 ? (
                  <>
                    {" "}
                    {handedIn === 1 ? "It is" : "All of it is"} returned.{" "}
                    <Link
                      href={`/classes/${classId}/grades`}
                      className="font-medium text-accent hover:underline"
                    >
                      See the grades
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
            {toGrade && !archived ? (
              <Link
                href={`${base}/students/${toGrade.student.id}`}
                className={buttonVariants({ size: "lg" })}
              >
                Grade {waiting} {waiting === 1 ? "student" : "students"}
              </Link>
            ) : null}
          </div>
          {GROUPS.map(([group, title]) => {
            const people = sorted.filter((r) => r.group === group);
            if (people.length === 0) return null;
            return (
              <section key={group} aria-labelledby={`g-${group}`}>
                <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 border-b border-border-subtle">
                  <h3 id={`g-${group}`} className="font-medium">
                    {title} <span className="font-normal text-text-2">{people.length}</span>
                  </h3>
                  {group === "missing" && !archived ? (
                    <RemindForm action={remindMissingAction.bind(null, classId, a.id)} />
                  ) : null}
                </div>
                <ul className="grid gap-x-6 sm:grid-cols-2">
                  {people.map(({ student, submission: s, status }) => (
                    <li key={student.id}>
                      <Link
                        href={`${base}/students/${student.id}`}
                        className="-mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 hover:bg-surface"
                      >
                        <Avatar id={student.id} name={student.name} size={36} />
                        <span className="min-w-0 flex-1 truncate font-medium">{student.name}</span>
                        {status === "turned_in_late" ? (
                          <span className="text-sm text-danger">Late</span>
                        ) : null}
                        {s && s.grade !== null ? (
                          <span className="tabular-nums">
                            {gradeText(s.grade, a.points)}
                            {isDraftGrade(s) ? (
                              <span className="text-sm text-text-2"> draft</span>
                            ) : null}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </section>
      )}
      {quiz && given.length > 0 ? (
        <section aria-labelledby="how-h">
          <h2 id="how-h" className="text-lg font-semibold tracking-tight">
            How each question went
          </h2>
          <ol className="mt-2 max-w-2xl space-y-3">
            {quiz.questions.map((q, i) => {
              const right = given.filter((g) => isRight(q, g[q.id]) === true).length;
              const share = Math.round((right / given.length) * 100);
              return (
                <li key={q.id}>
                  <p className="flex gap-4">
                    <span className="min-w-0 flex-1 truncate">
                      {i + 1}. {q.text}
                    </span>
                    <span className="text-text-2 tabular-nums">
                      {q.kind === "long"
                        ? `${given.filter((g) => g[q.id]).length} of ${given.length} wrote something`
                        : `${right} of ${given.length} right`}
                    </span>
                  </p>
                  {q.kind === "long" ? null : (
                    <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-border-subtle">
                      <div className="h-2 rounded-full bg-accent" style={{ width: `${share}%` }} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}
      {classes.length > 0 ? (
        <section aria-labelledby="copy-h" className="space-y-2">
          <h2 id="copy-h" className="text-lg font-semibold tracking-tight">
            Use it in another class
          </h2>
          <CopyAssignmentForm
            action={copyAssignmentAction.bind(null, classId, a.id)}
            classes={classes}
          />
        </section>
      ) : null}
    </>
  );
}

const GROUPS = [
  ["to_grade", "To grade"],
  ["missing", "Missing"],
  ["waiting", "Not turned in"],
  ["returned", "Returned"],
] as const;

async function StudentView({
  classId,
  assignment: a,
  archived,
  userId,
  timeZone,
  now,
  intro,
}: {
  classId: string;
  assignment: A;
  archived: boolean;
  userId: string;
  timeZone: string;
  now: Date;
  intro: (extra?: (item: WorkItem) => React.ReactNode) => React.ReactNode;
}) {
  const s = await submissionFor(a.id, userId);
  const facts = s ? { ...s, state: s.state as SubmissionState } : null;
  const status = statusTone(workStatus(a, facts, now), a.points !== null);
  const canEdit = !archived && editable(s);
  const canTurnIn = !archived && mayTurnIn(a, now);
  const canUnsubmit = !archived && mayUnsubmit(a, facts, now) && s !== null && mayRetake(a, s);
  const quiz = quizOf(a.quiz);
  const rubric = rubricOf(a.rubric);
  const answers = quiz ? cleanAnswers(quiz, s?.answers) : {};
  // What was right is shown once it was given back, or at once when the teacher chose that.
  const earned =
    !s || !quiz || canEdit
      ? null
      : s.state === "returned"
        ? partsOf(s.returnedParts)
        : quiz.show === "now"
          ? partsOf(s.parts)
          : null;
  const items = s?.items ?? [];
  const marked = await returnedMarks(a.id, userId);
  const comments = [...marked.values()].reduce((n, m) => n + notesOf(m.marks).length, 0);
  const boards = canEdit ? await copyableBoards(userId) : [];
  const back = s?.state === "returned";
  // What the teacher said stays in view while the student improves the work.
  const answered = s?.returnedAt || s?.returnedFeedback ? s : back ? s : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        {intro(
          canEdit
            ? (item) =>
                item.board?.viewersCanExport ? (
                  <WriteOnCopy
                    action={writeOnCopyAction.bind(null, classId, a.id, item.board.id)}
                    title={item.title}
                    copy={items.some(
                      (i) => i.boardId === worksheetCopyId(a.id, item.board!.id, userId),
                    )}
                  />
                ) : null
            : undefined,
        )}
      </div>
      <section
        aria-labelledby="yw-h"
        className="space-y-5 border-t border-border-subtle pt-6 lg:col-start-1"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="yw-h" className="text-lg font-semibold tracking-tight">
            Your work
          </h3>
          <span className={`text-sm font-medium ${status.className}`}>{status.text}</span>
        </div>
        {answered ? (
          <div className="space-y-2">
            {back ? null : <p className="text-sm font-medium text-text-2">Last time</p>}
            {answered.returnedGrade !== null ? (
              <p>
                <span className="text-4xl font-semibold tracking-tight tabular-nums">
                  {answered.returnedGrade}
                </span>
                {a.points ? <span className="text-text-2"> out of {a.points}</span> : null}
              </p>
            ) : a.points !== null ? (
              <p className="text-text-2">Returned without a grade.</p>
            ) : null}
            {answered.returnedFeedback ? (
              <p className="rounded-lg bg-surface p-4 whitespace-pre-wrap">
                {answered.returnedFeedback}
              </p>
            ) : null}
            {comments > 0 ? (
              <p className="font-medium">{countNotes(comments)} on your work</p>
            ) : null}
          </div>
        ) : null}
        {rubric && s?.returnedParts ? (
          <RubricTable rubric={rubric} parts={partsOf(s.returnedParts)} />
        ) : null}
        {quiz && !canEdit && s && s.turnedInAt ? (
          <QuizResult quiz={quiz} answers={answers} parts={earned} />
        ) : null}
        {!canEdit && s?.text ? <p className="whitespace-pre-wrap">{s.text}</p> : null}
        {items.map((i) => {
          const m = marked.get(i.id);
          const piece = m && pieceOf(i);
          return piece ? (
            <ReadWork key={i.id} piece={piece} marks={m.marks} there={m.there} />
          ) : null;
        })}
        <WorkItems
          items={canEdit ? items : items.filter((i) => !(marked.has(i.id) && pieceOf(i)))}
          label="Your work"
          remove={
            canEdit ? (itemId) => removeWorkItemAction.bind(null, classId, a.id, itemId) : undefined
          }
        />
        {canEdit && quiz ? (
          <QuizForm
            action={turnInAction.bind(null, classId, a.id)}
            saveUrl={`/api/classes/${classId}/assignments/${a.id}/quiz`}
            owner={userId}
            questions={asked(quiz, userId)}
            answers={answers}
            mayTurnIn={canTurnIn}
            showsNow={quiz.show === "now"}
          />
        ) : null}
        {canEdit && quiz && !canTurnIn ? (
          <p className="text-sm text-danger">
            The due time has passed and this assignment does not take late work.
          </p>
        ) : null}
        {canEdit && !quiz ? (
          <>
            <AnswerForm
              action={turnInAction.bind(null, classId, a.id)}
              saveUrl={`/api/classes/${classId}/assignments/${a.id}/work`}
              owner={userId}
              text={s?.text ?? ""}
              mayTurnIn={canTurnIn}
              hasItems={items.length > 0}
            >
              <AddWork
                uploadUrl={`/api/classes/${classId}/assignments/${a.id}/work`}
                allowedText={ALLOWED_TEXT}
                maxMb={MAX_MB}
                addLink={addWorkLinkAction.bind(null, classId, a.id)}
                newBoard={newWorkBoardAction.bind(null, classId, a.id)}
                copyBoard={copyWorkBoardAction.bind(null, classId, a.id)}
                boards={boards}
              />
            </AnswerForm>
            {canTurnIn ? null : (
              <p className="text-sm text-danger">
                The due time has passed and this assignment does not take late work.
              </p>
            )}
          </>
        ) : null}
        {s?.turnedInAt && s.state !== "draft" ? (
          <p className="text-sm text-text-2" role="status">
            Turned in {whenText(s.turnedInAt, timeZone)}
            {s.late ? ", after the due time" : ""}.
          </p>
        ) : null}
        {canUnsubmit ? (
          <SteadyForm action={unsubmitAction.bind(null, classId, a.id)}>
            <Button type="submit" variant="secondary" size="lg">
              {back ? "Improve and turn in again" : "Take back to change"}
            </Button>
            <p className="mt-2 text-sm text-text-2">
              {back
                ? "Your teacher grades it again after that."
                : "It is not turned in until you turn it in again."}
            </p>
          </SteadyForm>
        ) : null}
      </section>
      <div className="min-w-0 max-lg:border-t max-lg:border-border-subtle max-lg:pt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-2">
        <PrivateComments comments={s?.comments ?? []} timeZone={timeZone}>
          {archived ? null : (
            <PrivateCommentForm action={privateCommentAction.bind(null, classId, a.id, userId)} />
          )}
        </PrivateComments>
      </div>
    </div>
  );
}
