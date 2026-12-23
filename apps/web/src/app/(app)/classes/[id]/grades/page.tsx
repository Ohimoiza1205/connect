import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GradeGrid, type GridCell } from "@/components/classes/grade-grid";
import { buttonVariants } from "@/components/ui/button";
import { statusTone } from "@/server/assignments/format";
import {
  groupOf,
  isDraftGrade,
  workStatus,
  type SubmissionState,
} from "@/server/assignments/rules";
import { gradebook, listAssignments } from "@/server/assignments/service";
import { classForMember } from "@/server/classes/service";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Grades" };

/**
 * Grades (ASG-06). Teachers see every student and assignment and can download a CSV. Students
 * see only their own work, and only grades that were returned to them.
 */
export default async function GradesPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view) notFound();
  const now = new Date();
  if (view.role === "student") {
    const [list, subs] = await Promise.all([
      listAssignments(id, view.role),
      db().submission.findMany({
        where: { studentId: user.id, assignment: { classId: id } },
        select: {
          assignmentId: true,
          state: true,
          turnedInAt: true,
          late: true,
          returnedAt: true,
          returnedGrade: true,
        },
      }),
    ]);
    const mine = new Map(subs.map((s) => [s.assignmentId, s]));
    // Grades first, newest on top; then the rest in the order the class has it.
    const rows = list
      .map((a) => {
        const s = mine.get(a.id) ?? null;
        const status = workStatus(a, s ? { ...s, state: s.state as SubmissionState } : null, now);
        return {
          a,
          status: statusTone(status, a.points !== null),
          grade: s?.returnedGrade ?? null,
          back: status === "returned" ? (s?.returnedAt?.getTime() ?? 1) : 0,
        };
      })
      .sort((x, y) => y.back - x.back);
    return (
      <section aria-labelledby="gr-h" className="max-w-3xl space-y-3">
        <h2 id="gr-h" className="text-lg font-semibold tracking-tight">
          Your grades
        </h2>
        {list.length === 0 ? (
          <p className="text-text-2">No assignments yet.</p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {rows.map(({ a, status, grade }) => (
              <li key={a.id}>
                <Link
                  href={`/classes/${id}/assignments/${a.id}`}
                  className="-mx-3 flex min-h-18 items-center gap-4 rounded-lg px-3 py-2.5 hover:bg-surface"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium wrap-anywhere">{a.title}</span>
                    <span className={`block text-sm ${status.className}`}>{status.text}</span>
                  </span>
                  {grade !== null ? (
                    <span className="text-right whitespace-nowrap">
                      <span className="text-2xl font-semibold tabular-nums">{grade}</span>
                      {a.points ? <span className="text-text-2"> / {a.points}</span> : null}
                    </span>
                  ) : a.points ? (
                    <span className="text-right text-sm whitespace-nowrap text-text-2">
                      {a.points} points
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  const book = await gradebook(id);
  return (
    <section aria-labelledby="gb-h" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="gb-h" className="text-lg font-semibold tracking-tight">
          Gradebook
        </h2>
        {book.assignments.length > 0 && book.students.length > 0 ? (
          <a
            href={`/api/classes/${id}/grades`}
            className={buttonVariants({ variant: "secondary", className: "min-h-11" })}
          >
            Download CSV
          </a>
        ) : null}
      </div>
      {book.assignments.length === 0 || book.students.length === 0 ? (
        <p className="text-text-2">
          {book.students.length === 0 ? "No students yet." : "No assignments yet."}
        </p>
      ) : (
        <GradeGrid
          base={`/classes/${id}`}
          work={book.assignments.map(({ id, title, points }) => ({ id, title, points }))}
          students={book.students.map((st) => ({
            id: st.id,
            name: st.name,
            cells: book.assignments.map((a): GridCell => {
              const c = book.cell(a.id, st.id);
              const status = workStatus(
                a,
                c ? { ...c, state: c.state as SubmissionState } : null,
                now,
              );
              // Work without points is never "missing" from the grades.
              const undone = status === "missing" && a.points === null;
              const kind = undone ? "waiting" : groupOf(status);
              const late = status === "turned_in_late" ? "Late" : null;
              if (c && c.grade !== null) {
                return {
                  kind,
                  text: String(c.grade),
                  note: isDraftGrade(c) ? "draft" : late,
                };
              }
              const words = {
                to_grade: "To grade",
                missing: "Missing",
                waiting: undone ? "Not done" : "Not yet",
              };
              return { kind, text: kind === "returned" ? "Returned" : words[kind], note: late };
            }),
          }))}
        />
      )}
    </section>
  );
}
