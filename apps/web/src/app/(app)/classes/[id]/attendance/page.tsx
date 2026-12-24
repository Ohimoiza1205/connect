import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/back-link";
import { AppIcon } from "@/components/app/icons";
import { buttonVariants } from "@/components/ui/button";
import { attendance } from "@/server/classes/attendance";
import { classForMember } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Attendance" };

const day = (d: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${d}T12:00:00Z`),
  );

/** Who came to which class meeting, for the teachers (D-083). */
export default async function AttendancePage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view || view.role === "student") notFound();
  const { days, students } = await attendance(view.classroom);
  const ready = days.length > 0 && students.length > 0;
  return (
    <section aria-labelledby="att-h" className="space-y-3">
      <BackLink href={`/classes/${id}/people`}>People</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="att-h" className="text-lg font-semibold tracking-tight">
          Attendance
        </h2>
        {ready ? (
          <a
            href={`/api/classes/${id}/attendance`}
            className={buttonVariants({ variant: "secondary", className: "min-h-11" })}
          >
            Download CSV
          </a>
        ) : null}
      </div>
      {!ready ? (
        <p className="text-text-2">
          {students.length === 0 ? "No students yet." : "There was no class meeting yet."}
        </p>
      ) : (
        <div
          role="region"
          aria-labelledby="att-h"
          tabIndex={0}
          className="max-h-[75vh] overflow-auto rounded-lg border border-border-subtle"
        >
          <table className="border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky top-0 left-0 z-20 min-w-40 border-b border-border-subtle bg-surface px-3 py-2.5 font-medium"
                >
                  Student
                </th>
                <th
                  scope="col"
                  className="sticky top-0 z-10 border-b border-border-subtle bg-surface px-3 py-2.5 font-medium"
                >
                  Came
                </th>
                {days.map((d) => (
                  <th
                    key={d}
                    scope="col"
                    className="sticky top-0 z-10 border-b border-border-subtle bg-surface px-3 py-2.5 text-center font-medium whitespace-nowrap"
                  >
                    {day(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-52 truncate border-b border-border-subtle bg-bg px-3 py-2.5 font-medium"
                  >
                    {s.name}
                  </th>
                  <td className="border-b border-border-subtle px-3 py-2.5 whitespace-nowrap tabular-nums">
                    {s.came.filter(Boolean).length} of {s.could.filter(Boolean).length}
                  </td>
                  {s.came.map((came, i) => (
                    <td
                      key={days[i]}
                      className="border-b border-border-subtle px-3 py-2.5 text-center"
                    >
                      {came ? (
                        <>
                          <AppIcon name="check" size={20} className="mx-auto text-success" />
                          <span className="sr-only">Came</span>
                        </>
                      ) : s.could[i] ? (
                        <span className="text-text-2">No</span>
                      ) : (
                        <span className="sr-only">Not in the class yet</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
