import { SteadyForm } from "@/components/ui/steady-form";
import { MarkQuiz, MarkRubric } from "@/components/classes/mark-parts";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { cleanAnswers, quizOf } from "@/lib/quiz";
import { rubricOf } from "@/lib/rubric";
import { ReadWork, WriteOnWork } from "@/components/classes/marked-work";
import { firstName } from "@/lib/names";
import { pieceOf } from "@/lib/piece";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrivateCommentForm } from "@/components/classes/assignment-forms";
import { GradePanel } from "@/components/classes/grade-panel";
import { GradingStack, type StackPerson } from "@/components/classes/grading-stack";
import { PrivateComments, WorkItems } from "@/components/classes/work-items";
import {
  gradeAction,
  privateCommentAction,
  reopenQuizAction,
  withdrawWordsAction,
} from "@/server/actions/assignments";
import { gradeText, statusTone, whenText } from "@/server/assignments/format";
import { groupOf, workStatus, type SubmissionState } from "@/server/assignments/rules";
import {
  assignmentInClass,
  earlierGrades,
  mayTeacherSee,
  nextToGrade,
  partsOf,
  savedComments,
  submissionsForTeacher,
  workForTeacher,
} from "@/server/assignments/service";
import { returnedMarks } from "@/server/assignments/marks";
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
  const a = await assignmentInClass(aid, id, view.role);
  if (!a) notFound();
  // Nobody has work to hand in for something the class has not been given.
  if (!a.publishedAt) redirect(`/classes/${id}/assignments/${aid}`);
  const rows = await submissionsForTeacher(id, aid);
  const index = rows.findIndex((r) => r.student.id === sid);
  if (index < 0) notFound();
  const student = rows[index]!.student;
  const s = await workForTeacher(aid, sid);
  const archived = Boolean(view.classroom.archivedAt);
  const timeZone = user.timeZone ?? "UTC";
  const status = statusTone(
    workStatus(a, s ? { ...s, state: s.state as SubmissionState } : null, new Date()),
  );
  const base = `/classes/${id}/assignments/${aid}`;
  const now = new Date();
  const people: StackPerson[] = rows.map((r) => {
    const f = r.submission;
    const st = workStatus(a, f ? { ...f, state: f.state as SubmissionState } : null, now);
    return {
      id: r.student.id,
      name: r.student.name,
      state: groupOf(st),
      text: st === "assigned" ? "not turned in" : statusTone(st).text.toLowerCase(),
    };
  });
  const first = firstName(student.name);
  const pieces = (s?.items ?? []).flatMap((i) => pieceOf(i) ?? []);
  const quiz = quizOf(a.quiz);
  const rubric = rubricOf(a.rubric);
  const partsUrl = `/api/classes/${id}/assignments/${aid}/students/${sid}/parts`;
  const [given, grades, saved] = await Promise.all([
    returnedMarks(aid, sid),
    earlierGrades(aid, sid),
    savedComments(user.id),
  ]);
  return (
    <div className="space-y-6">
      <Link
        href={base}
        className="inline-flex min-h-6 items-center font-medium text-accent hover:underline"
      >
        Back to {a.title}
      </Link>
      {people.length > 1 ? <GradingStack people={people} current={sid} base={base} /> : null}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-8 lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_21.25rem]">
        <section aria-labelledby="sw-h" className="min-w-0 space-y-4">
          <div>
            <h2 id="sw-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
              {student.name}
            </h2>
            <p className="mt-1 text-text-2">
              <span className={status.className}>{status.text}</span>
              {s?.turnedInAt && s.state !== "draft"
                ? `, ${whenText(s.turnedInAt, timeZone)}${s.late ? ", after the due time" : ""}`
                : ""}
            </p>
          </div>
          {s && mayTeacherSee(s) ? (
            <>
              {s.text ? (
                <p
                  aria-label="Answer"
                  className="max-w-[70ch] text-[1.0625rem] leading-relaxed whitespace-pre-wrap"
                >
                  {s.text}
                </p>
              ) : null}
              {pieces.map((piece) =>
                archived ? (
                  <ReadWork
                    key={piece.id}
                    piece={piece}
                    marks={given.get(piece.id)?.marks ?? []}
                    there={given.get(piece.id)?.there}
                  />
                ) : (
                  <WriteOnWork
                    key={piece.id}
                    piece={piece}
                    owner={user.id}
                    studentName={first}
                    earlier={
                      given.get(piece.id)?.there === false ? given.get(piece.id)!.marks : undefined
                    }
                    saveUrl={`/api/classes/${id}/assignments/${aid}/students/${sid}/marks/${piece.id}`}
                  />
                ),
              )}
              <WorkItems
                items={s.items.filter((i) => !pieces.some((p) => p.id === i.id))}
                label="Handed-in work"
                boardNote="view only"
              />
              {quiz ? (
                <>
                  <MarkQuiz
                    key={`${sid} ${s.turnedInAt?.getTime()}`}
                    quiz={quiz}
                    answers={cleanAnswers(quiz, s.answers)}
                    parts={partsOf(s.parts)}
                    saveUrl={partsUrl}
                    readOnly={archived}
                  />
                  {archived ? null : (
                    <ConfirmDelete
                      action={reopenQuizAction.bind(null, id, aid, sid)}
                      label={`Let ${first} answer again`}
                      question={`Let ${first} answer again?`}
                      detail="The answers stay and can be changed until the quiz is turned in again."
                      danger={false}
                      verb="Yes, once more"
                      doing="One moment"
                      failure="Something went wrong."
                      className="min-h-11 font-medium text-accent hover:underline"
                    >
                      Let {first} answer again
                    </ConfirmDelete>
                  )}
                </>
              ) : null}
              {!quiz && !s.text && s.items.length === 0 ? (
                <p className="text-text-2">Marked as done, with nothing attached.</p>
              ) : null}
            </>
          ) : (
            <p className="text-text-2">
              {s?.state === "returned"
                ? `Graded without work turned in on Connect.`
                : s?.turnedInAt
                  ? `${first} took this back to change it. You see it when it is turned in again.`
                  : `You see ${first}\u2019s work when it is turned in. You can already write a grade, for work on paper.`}
            </p>
          )}
        </section>
        <section
          aria-labelledby="g-h"
          className="space-y-4 rounded-xl border border-border-subtle bg-raised p-5 lg:sticky lg:top-20 lg:row-span-2"
        >
          <h2 id="g-h" className="sr-only">
            Grade
          </h2>
          {s?.state === "returned" ? (
            <p className="text-sm text-text-2">
              Returned{s.returnedAt ? ` ${whenText(s.returnedAt, timeZone)}` : ""}
              {s.returnedGrade !== null ? ` with ${gradeText(s.returnedGrade, a.points)}` : ""}
              {grades.now?.by && grades.now.by.name !== user.name
                ? ` by ${grades.now.by.name}`
                : ""}
              . Changes stay a draft until you return it again.
            </p>
          ) : null}
          {archived ? (
            <p>
              {s?.grade !== null && s?.grade !== undefined
                ? `Grade: ${gradeText(s.grade, a.points)}`
                : "No grade."}
            </p>
          ) : (
            <>
              {rubric ? (
                <MarkRubric
                  key={`r ${sid}`}
                  rubric={rubric}
                  parts={partsOf(s?.parts)}
                  saveUrl={partsUrl}
                />
              ) : null}
              <GradePanel
                key={sid}
                saved={saved}
                more={s?.state === "turned_in" && nextToGrade(rows, sid) !== null}
                action={gradeAction.bind(null, id, aid, sid)}
                saveUrl={`/api/classes/${id}/assignments/${aid}/students/${sid}/grade`}
                owner={user.id}
                points={a.points}
                grade={s?.grade !== null && s?.grade !== undefined ? String(s.grade) : ""}
                feedback={s?.feedback ?? ""}
                studentName={first}
                sawWork={Boolean(s && mayTeacherSee(s))}
              />
            </>
          )}
          {grades.before.length > 0 ? (
            <details className="border-t border-border-subtle pt-4 text-sm">
              <summary className="cursor-pointer py-1 font-medium">Earlier grades</summary>
              <ul className="mt-2 space-y-3">
                {grades.before.map((g) => (
                  <li key={g.id}>
                    <p>
                      {g.grade !== null ? gradeText(g.grade, a.points) : "No grade"}
                      <span className="text-text-2">
                        , {whenText(g.at, timeZone)}
                        {g.by ? `, by ${g.by.name}` : ""}
                      </span>
                    </p>
                    {g.feedback ? (
                      <>
                        <p className="wrap-anywhere whitespace-pre-wrap text-text-2">
                          {g.feedback}
                        </p>
                        {archived ? null : (
                          <SteadyForm action={withdrawWordsAction.bind(null, id, aid, sid, g.id)}>
                            <button
                              type="submit"
                              className="min-h-11 font-medium text-accent hover:underline"
                            >
                              Delete these words
                            </button>
                          </SteadyForm>
                        )}
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
        <div className="min-w-0">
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
      </div>
    </div>
  );
}
