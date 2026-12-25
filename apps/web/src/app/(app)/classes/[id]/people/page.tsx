import { SteadyForm } from "@/components/ui/steady-form";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/app/avatar";
import { MemberMenu } from "@/components/classes/member-menu";
import { buttonVariants } from "@/components/ui/button";
import { InviteForm } from "@/components/classes/forms";
import {
  approveAction,
  cancelInviteAction,
  inviteAction,
  leaveAction,
  removeMemberAction,
} from "@/server/actions/classes";
import { classForMember, people } from "@/server/classes/service";
import { longDate } from "@/lib/relative-time";
import { canInClass, type ClassRole } from "@/server/policy";
import { inviteOnly } from "@/server/admission";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Class people" };

const ROLE: Record<string, string> = {
  owner: "Teacher",
  coteacher: "Co-teacher",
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
  const [{ members, invites, removedAt }, byInvitation] = await Promise.all([
    people(c.id),
    canInvite ? inviteOnly() : false,
  ]);
  const active = members.filter((m) => m.state === "active");
  const teachers = active.filter((m) => m.role !== "student");
  const students = active.filter((m) => m.role === "student");
  const pending = members.filter((m) => m.state === "pending");
  // Students see names only. Teachers also see email addresses to tell people apart.
  const showEmail = role !== "student";

  const list = (rows: typeof active) => (
    <ul className="mt-2 divide-y divide-border-subtle">
      {rows.map((m) => (
        <li key={m.id} className="flex items-center gap-3 py-2">
          <Avatar id={m.userId} name={m.user.name} size={40} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {m.user.name}
              {m.userId === user.id ? " (you)" : ""}
            </p>
            {/* Everyone under "Students" is one, so only teachers are told apart. */}
            <p className="text-sm wrap-anywhere text-text-2 empty:hidden">
              {[m.role === "student" ? null : ROLE[m.role], showEmail ? m.user.email : null]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          {m.userId !== user.id ? (
            <MemberMenu
              id={m.userId}
              name={m.user.name}
              remove={
                canInClass(ctx(m.role as ClassRole), "remove_member").allowed
                  ? removeMemberAction.bind(null, c.id, m.userId)
                  : undefined
              }
            />
          ) : null}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-8">
      {canInvite && pending.length > 0 ? (
        <section aria-labelledby="req-h">
          <h2 id="req-h" className="text-lg font-semibold tracking-tight">
            Asking to join ({pending.length})
          </h2>
          <ul className="mt-2 divide-y divide-border-subtle">
            {pending.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{m.user.name}</p>
                  <p className="text-sm text-text-2">{m.user.email}</p>
                  {removedAt.has(m.userId) ? (
                    <p className="text-sm font-medium text-warning">
                      Was removed from this class on{" "}
                      {longDate(removedAt.get(m.userId)!, user.timeZone ?? "UTC")}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <SteadyForm action={approveAction.bind(null, c.id, m.userId, false)}>
                    <button
                      type="submit"
                      className="min-h-11 px-2 font-medium text-text-2 hover:text-danger"
                    >
                      Decline<span className="sr-only"> {m.user.name}</span>
                    </button>
                  </SteadyForm>
                  <SteadyForm action={approveAction.bind(null, c.id, m.userId, true)}>
                    <button type="submit" className={buttonVariants()}>
                      Approve<span className="sr-only"> {m.user.name}</span>
                    </button>
                  </SteadyForm>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="teachers-h">
        <h2 id="teachers-h" className="text-lg font-semibold tracking-tight">
          Teachers
        </h2>
        {list(teachers)}
      </section>
      <section aria-labelledby="students-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="students-h" className="text-lg font-semibold tracking-tight">
            Students ({students.length})
          </h2>
          {showEmail && students.length > 0 ? (
            <Link
              href={`/classes/${c.id}/attendance`}
              className="flex min-h-11 items-center font-medium text-accent hover:underline"
            >
              Attendance
            </Link>
          ) : null}
        </div>
        {students.length > 0 ? (
          list(students)
        ) : (
          <p className="mt-1 text-text-2">
            No students yet.
            {canInvite ? " Share the class code or link, or invite them by email." : ""}
          </p>
        )}
      </section>
      {canInvite ? (
        <section aria-labelledby="invite-h" className="space-y-3">
          <h2 id="invite-h" className="text-lg font-semibold tracking-tight">
            Invite
          </h2>
          {byInvitation ? (
            <p className="max-w-prose text-text-2">
              People without an account need an email invitation. The class code is not enough.
            </p>
          ) : null}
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
                    <SteadyForm action={cancelInviteAction.bind(null, c.id, i.id)}>
                      <button type="submit" className="text-text-2 hover:text-danger">
                        Cancel<span className="sr-only"> invitation for {i.email}</span>
                      </button>
                    </SteadyForm>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
      {canLeave ? (
        <ConfirmDelete
          action={leaveAction.bind(null, c.id)}
          label="Leave this class"
          question={`Leave ${c.name}?`}
          detail={
            role !== "student"
              ? "To teach it again you need a new invitation from its owner."
              : "You no longer see its work and its meetings. The class code brings you back."
          }
          verb="Leave"
          doing="Leaving"
          failure="You are still in the class."
          className="min-h-11 text-danger hover:underline"
        >
          Leave this class
        </ConfirmDelete>
      ) : null}
    </div>
  );
}
