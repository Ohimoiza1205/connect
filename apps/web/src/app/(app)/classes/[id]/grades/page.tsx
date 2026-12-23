import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { gradeText, statusTone } from "@/server/assignments/format";
import { workStatus, type SubmissionState } from "@/server/assignments/rules";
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
      listAssignments(id),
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
    return (
      <section aria-labelledby="gr-h" className="space-y-3">
        <h2 id="gr-h" className="text-lg font-semibold tracking-tight">
          Your grades
        </h2>
        {list.length === 0 ? (
          <p className="text-text-2">No assignments yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border-subtle">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-text-2">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Assignment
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
                {list.map((a) => {
                  const s = mine.get(a.id) ?? null;
                  const status = statusTone(
                    workStatus(a, s ? { ...s, state: s.state as SubmissionState } : null, now),
                  );
                  return (
                    <tr key={a.id}>
                      <th scope="row" className="px-4 py-2 font-normal">
                        <Link
                          href={`/classes/${id}/assignments/${a.id}`}
                          className="font-medium hover:underline"
                        >
                          {a.title}
                        </Link>
                      </th>
                      <td className={`px-4 py-2 ${status.className}`}>{status.text}</td>
                      <td className="px-4 py-2">
                        {s?.returnedAt && s.returnedGrade !== null
                          ? gradeText(s.returnedGrade, a.points)
                          : a.points
                            ? `Out of ${a.points}`
                            : "Not graded"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Download CSV
          </a>
        ) : null}
      </div>
      <p className="text-text-2">
        Grades in italics are drafts that students cannot see until you return them.
      </p>
      {book.assignments.length === 0 || book.students.length === 0 ? (
        <p className="text-text-2">
          {book.students.length === 0 ? "No students yet." : "No assignments yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border-subtle">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-text-2">
              <tr>
                <th scope="col" className="sticky left-0 bg-surface px-4 py-2 font-medium">
                  Student
                </th>
                {book.assignments.map((a) => (
                  <th key={a.id} scope="col" className="min-w-32 px-4 py-2 font-medium">
                    <Link href={`/classes/${id}/assignments/${a.id}`} className="hover:underline">
                      {a.title}
                    </Link>
                    <span className="block text-xs font-normal text-muted">
                      {a.points ? `out of ${a.points}` : "not graded"}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {book.students.map((st) => (
                <tr key={st.id}>
                  <th scope="row" className="sticky left-0 bg-bg px-4 py-2 font-medium">
                    {st.name}
                  </th>
                  {book.assignments.map((a) => {
                    const c = book.cell(a.id, st.id);
                    const status = workStatus(
                      a,
                      c ? { ...c, state: c.state as SubmissionState } : null,
                      now,
                    );
                    const href = `/classes/${id}/assignments/${a.id}/students/${st.id}`;
                    const tone = statusTone(status);
                    return (
                      <td key={a.id} className="px-4 py-2">
                        <Link href={href} className="hover:underline">
                          {c && c.grade !== null ? (
                            <span className={c.state === "returned" ? "" : "italic"}>
                              {gradeText(c.grade, a.points)}
                            </span>
                          ) : (
                            <span className={tone.className}>
                              {status === "assigned" ? "Not turned in" : tone.text}
                            </span>
                          )}
                          <span className="sr-only">
                            , {st.name}, {a.title}
                          </span>
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
