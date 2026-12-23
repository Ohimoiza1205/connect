import { notFound } from "next/navigation";
import { ClassHead } from "@/components/classes/class-head";
import { ClassCode } from "@/components/classes/class-code";
import { ClassTabs } from "@/components/classes/class-tabs";
import { buttonVariants } from "@/components/ui/button";
import { startClassMeetingAction } from "@/server/actions/classes";
import { classForMember, classLink, inMeetingNow } from "@/server/classes/service";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

/** Class header (S15): name, code for teachers, the class meeting, and the tabs. */
export default async function ClassLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view) notFound();
  const { classroom: c, role } = view;
  const teacher = role !== "student";
  const [owner, live, meeting] = await Promise.all([
    db().user.findUnique({ where: { id: c.ownerId }, select: { name: true } }),
    inMeetingNow(c.meetingId),
    c.meetingId
      ? db().meeting.findUnique({
          where: { id: c.meetingId },
          select: { code: true, status: true },
        })
      : null,
  ]);
  const archived = Boolean(c.archivedAt);
  return (
    <div className="space-y-6">
      <ClassHead
        id={c.id}
        name={c.name}
        line={[c.section, teacher && c.ownerId === user.id ? null : owner?.name]
          .filter(Boolean)
          .join(", ")}
        description={c.description}
        action={
          archived ? null : teacher ? (
            <form action={startClassMeetingAction.bind(null, c.id)}>
              <button type="submit" className={buttonVariants({ size: "lg" })}>
                {live > 0 ? "Join class meeting" : "Start class meeting"}
              </button>
            </form>
          ) : live > 0 && meeting?.status === "scheduled" ? (
            <a href={`/m/${meeting.code}`} className={buttonVariants({ size: "lg" })}>
              Join class meeting
            </a>
          ) : null
        }
        code={
          teacher && !archived ? <ClassCode code={c.code} link={classLink(c.code)} /> : undefined
        }
        notices={
          <>
            {archived ? (
              <p role="status" className="rounded-md bg-warning-subtle px-3 py-2 text-sm">
                This class is archived. You can look at everything, but nothing can be added or
                changed.
              </p>
            ) : null}
            {!archived && live > 0 ? (
              <p className="rounded-md bg-accent-subtle px-3 py-2 text-sm">
                Class meeting in progress ({live} {live === 1 ? "person" : "people"}).
              </p>
            ) : null}
          </>
        }
      />
      <ClassTabs classId={c.id} teacher={teacher} />
      {children}
    </div>
  );
}
