import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AssignmentForm } from "@/components/classes/assignment-forms";
import { createAssignmentAction } from "@/server/actions/assignments";
import { classFor } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Create assignment" };

export default async function NewAssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classFor(id, user.id, "create_assignment");
  if (!view) notFound();
  return (
    <section aria-labelledby="new-h" className="space-y-4">
      <h2 id="new-h" className="text-lg font-semibold">
        Create assignment
      </h2>
      <p className="text-sm text-text-2">
        After you create it, you can attach files, links and whiteboards.
      </p>
      <AssignmentForm
        action={createAssignmentAction.bind(null, id)}
        submitLabel="Create assignment"
        timeZone={user.timeZone ?? "UTC"}
      />
    </section>
  );
}
