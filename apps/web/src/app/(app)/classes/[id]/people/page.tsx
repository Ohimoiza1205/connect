import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InviteForm } from "@/components/classes/forms";
import {
  approveAction,
  cancelInviteAction,
  inviteAction,
  leaveAction,
  removeMemberAction,
} from "@/server/actions/classes";
import { classForMember, people } from "@/server/classes/service";
import { canInClass, type ClassRole } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Class people" };

const ROLE: Record<string, string> = {
  owner: "Teacher",
  coteacher: "Co-teacher",
  student: "Student",
};

/** People (CLS-02, CLS-03): teachers, students, join requests and invitations. */
export default async function PeoplePage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view) notFound();
  const { classroom: c, role } = view;
  const ctx = (targetRole?: ClassRole) => ({
    role,
    targetRole,
    archived: Boolean(c.archivedAt),
    settings: { studentsCanPost: c.studentsCanPost, studentsCanComment: c.studentsCanComment },
  });
  const canInvite = canInClass(ctx(), "invite_member").allowed;
  const canLeave = canInClass(ctx(), "leave").allowed;
  const { members, invites } = await people(c.id);
  const active = members.filter((m) => m.state === "active");
  const teachers = active.filter((m) => m.role !== "student");
  const students = active.filter((m) => m.role === "student");
  const pending = members.filter((m) => m.state === "pending");
  // Students see names only. Teachers also see email addresses to tell people apart.
  const showEmail = role !== "student";

  const list = (rows: typeof active) => (
    <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border-subtle">
      {rows.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="min-w-0">
            <p className="font-medium">
              {m.user.name}
              {m.userId === user.id ? " (you)" : ""}
            </p>
            <p className="text-sm text-muted">
              {[ROLE[m.role], showEmail ? m.user.email : null].filter(Boolean).join(". ")}
            </p>
          </div>
          {m.userId !== user.id && canInClass(ctx(m.role as ClassRole), "remove_member").allowed ? (
            <form action={removeMemberAction.bind(null, c.id, m.userId)}>
              <button type="submit" className="text-sm text-text-2 hover:text-danger">
                Remove<span className="sr-only"> {m.user.name}</span>
              </button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-8">
      {canInvite && pending.length > 0 ? (
        <section aria-labelledby="req-h">
          <h2 id="req-h" className="text-base font-semibold">
            Asking to join ({pending.length})
          </h2>
          <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {pending.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div>
                  <p className="font-medium">{m.user.name}</p>
                  <p className="text-sm text-muted">{m.user.email}</p>
                </div>
                <div className="flex gap-3">
                  <form action={approveAction.bind(null, c.id, m.userId, false)}>
                    <button type="submit" className="text-sm text-text-2 hover:text-danger">
                      Decline<span className="sr-only"> {m.user.name}</span>
                    </button>
                  </form>
                  <form action={approveAction.bind(null, c.id, m.userId, true)}>
                    <button
                      type="submit"
                      className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-on-accent"
                    >
                      Approve<span className="sr-only"> {m.user.name}</span>
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="teachers-h">
        <h2 id="teachers-h" className="text-base font-semibold">
          Teachers
        </h2>
        {list(teachers)}
      </section>
      <section aria-labelledby="students-h">
        <h2 id="students-h" className="text-base font-semibold">
          Students ({students.length})
        </h2>
        {students.length > 0 ? (
          list(students)
        ) : (
          <p className="mt-2 text-sm text-text-2">
            No students yet.
            {canInvite ? " Share the class code or link, or invite them by email." : ""}
          </p>
        )}
      </section>
      {canInvite ? (
        <section aria-labelledby="invite-h" className="space-y-3">
          <h2 id="invite-h" className="text-base font-semibold">
            Invite
          </h2>
          <InviteForm action={inviteAction.bind(null, c.id)} canInviteTeachers />
          {invites.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold">Invited, not joined yet</h3>
              <ul className="mt-1 text-sm">
                {invites.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 py-1">
                    <span>
                      {i.email} ({i.role === "coteacher" ? "co-teacher" : "student"})
                    </span>
                    <form action={cancelInviteAction.bind(null, c.id, i.id)}>
                      <button type="submit" className="text-text-2 hover:text-danger">
                        Cancel<span className="sr-only"> invitation for {i.email}</span>
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
      {canLeave ? (
        <form action={leaveAction.bind(null, c.id)}>
          <button type="submit" className="text-sm text-danger hover:underline">
            Leave this class
          </button>
        </form>
      ) : null}
    </div>
  );
}
