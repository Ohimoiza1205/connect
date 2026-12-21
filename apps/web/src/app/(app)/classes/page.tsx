import type { Metadata } from "next";
import Link from "next/link";
import { JoinClassForm } from "@/components/classes/forms";
import { buttonVariants } from "@/components/ui/button";
import { joinClassAction } from "@/server/actions/classes";
import { listClasses } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Classes" };

type Item = Awaited<ReturnType<typeof listClasses>>[number];

function Rows({ items }: { items: Item[] }) {
  return (
    <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border-subtle">
      {items.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            {c.pending ? (
              <span className="font-medium">{c.name}</span>
            ) : (
              <Link href={`/classes/${c.id}`} className="font-medium hover:underline">
                {c.name}
              </Link>
            )}
            <p className="text-sm text-muted">
              {[
                c.section,
                `Teacher: ${c.teacher}`,
                c.role !== "student" ? `${c.students} students` : null,
              ]
                .filter(Boolean)
                .join(". ")}
            </p>
          </div>
          <span className="text-sm text-text-2">
            {c.pending
              ? "Waiting for a teacher to approve you"
              : c.role === "owner"
                ? "Teacher"
                : c.role === "coteacher"
                  ? "Co-teacher"
                  : "Student"}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function ClassesPage() {
  const { user } = await requireActiveUser();
  const all = await listClasses(user.id);
  const active = all.filter((c) => !c.archived);
  const teaching = active.filter((c) => c.role !== "student");
  const learning = active.filter((c) => c.role === "student");
  const archived = all.filter((c) => c.archived && !c.pending);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Classes</h1>
        <Link href="/classes/new" className={buttonVariants()}>
          Create class
        </Link>
      </div>
      <JoinClassForm action={joinClassAction} />
      {active.length === 0 ? (
        <p className="text-sm text-text-2">
          No classes yet. Create a class to teach, or join one with the code your teacher gave you.
        </p>
      ) : null}
      {teaching.length > 0 ? (
        <section aria-labelledby="teach-h">
          <h2 id="teach-h" className="text-base font-semibold">
            Teaching
          </h2>
          <Rows items={teaching} />
        </section>
      ) : null}
      {learning.length > 0 ? (
        <section aria-labelledby="learn-h">
          <h2 id="learn-h" className="text-base font-semibold">
            Enrolled
          </h2>
          <Rows items={learning} />
        </section>
      ) : null}
      {archived.length > 0 ? (
        <section aria-labelledby="arch-h">
          <h2 id="arch-h" className="text-base font-semibold">
            Archived
          </h2>
          <Rows items={archived} />
        </section>
      ) : null}
    </div>
  );
}
