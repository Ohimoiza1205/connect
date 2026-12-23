import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentForm, DeleteAssignmentForm } from "@/components/classes/assignment-forms";
import { deleteAssignmentAction, updateAssignmentAction } from "@/server/actions/assignments";
import { assignmentInClass } from "@/server/assignments/service";
import { classFor } from "@/server/classes/service";
import { utcToZoned } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Edit assignment" };

export default async function EditAssignmentPage({
  params,
}: {
  params: Promise<{ id: string; aid: string }>;
}) {
  const { user } = await requireActiveUser();
  const { id, aid } = await params;
  const view = await classFor(id, user.id, "create_assignment");
  const a = view ? await assignmentInClass(aid, id, view.role) : null;
  if (!a) notFound();
  const timeZone = user.timeZone ?? "UTC";
  const due = a.dueAt ? utcToZoned(a.dueAt, timeZone) : null;
  return (
    <div className="space-y-8">
      <section aria-labelledby="edit-h" className="space-y-4">
        <p className="text-sm">
          <Link href={`/classes/${id}/assignments/${aid}`} className="text-accent hover:underline">
            Back to the assignment
          </Link>
        </p>
        <h2 id="edit-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
          Edit assignment
        </h2>
        <AssignmentForm
          action={updateAssignmentAction.bind(null, id, aid)}
          submitLabel="Save changes"
          timeZone={timeZone}
          defaults={{
            title: a.title,
            instructions: a.instructions ?? "",
            points: a.points === null ? "" : String(a.points),
            dueDate: due?.date ?? "",
            dueTime: due?.time ?? "23:59",
            allowLate: a.allowLate,
          }}
        />
      </section>
      <section aria-labelledby="del-h" className="space-y-3 border-t border-border-subtle pt-6">
        <h2 id="del-h" className="text-lg font-semibold tracking-tight">
          Delete assignment
        </h2>
        <DeleteAssignmentForm action={deleteAssignmentAction.bind(null, id, aid)} />
      </section>
    </div>
  );
}
