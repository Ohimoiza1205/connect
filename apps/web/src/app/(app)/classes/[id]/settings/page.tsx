import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteClassForm, SettingsForm, TransferForm } from "@/components/classes/forms";
import { Button } from "@/components/ui/button";
import {
  archiveAction,
  deleteClassAction,
  resetCodeAction,
  transferAction,
  updateClassAction,
} from "@/server/actions/classes";
import { classForMember, people } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Class settings" };

/** Settings for teachers; archive, transfer and delete for the owner only (CLS-07). */
export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view || view.role === "student") notFound();
  const { classroom: c, role } = view;
  const archived = Boolean(c.archivedAt);
  const coteachers =
    role === "owner"
      ? (await people(c.id)).members
          .filter((m) => m.role === "coteacher" && m.state === "active")
          .map((m) => ({ id: m.userId, name: m.user.name }))
      : [];
  return (
    <div className="space-y-10">
      {archived ? null : (
        <>
          <SettingsForm
            action={updateClassAction.bind(null, c.id)}
            values={{
              name: c.name,
              section: c.section ?? "",
              description: c.description ?? "",
              joinApproval: c.joinApproval,
              studentsCanPost: c.studentsCanPost,
              studentsCanComment: c.studentsCanComment,
            }}
          />
          <section aria-labelledby="code-h" className="space-y-2">
            <h2 id="code-h" className="text-lg font-semibold tracking-tight">
              Class code
            </h2>
            <p className="text-text-2">
              Reset the code if it was shared with the wrong people. The old code and link stop
              working; members stay in the class.
            </p>
            <form action={resetCodeAction.bind(null, c.id)}>
              <Button type="submit" variant="secondary">
                Reset class code
              </Button>
            </form>
          </section>
        </>
      )}
      {role === "owner" ? (
        <section aria-labelledby="owner-h" className="space-y-6 border-t border-border-subtle pt-6">
          <h2 id="owner-h" className="text-lg font-semibold tracking-tight">
            Owner controls
          </h2>
          <div className="space-y-2">
            <p className="text-text-2">
              {archived
                ? "Restore the class to use it again."
                : "Archive the class at the end of a term. Everyone keeps read-only access."}
            </p>
            <form action={archiveAction.bind(null, c.id, !archived)}>
              <Button type="submit" variant="secondary">
                {archived ? "Restore class" : "Archive class"}
              </Button>
            </form>
          </div>
          {coteachers.length > 0 ? (
            <TransferForm action={transferAction.bind(null, c.id)} coteachers={coteachers} />
          ) : (
            <p className="text-text-2">
              To hand this class to someone else, invite them as a co-teacher first.
            </p>
          )}
          <DeleteClassForm action={deleteClassAction.bind(null, c.id)} name={c.name} />
        </section>
      ) : null}
    </div>
  );
}
