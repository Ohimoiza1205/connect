import { SteadyForm } from "@/components/ui/steady-form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/icons";
import { ClassHead, ClassIntro, StartMeeting } from "@/components/classes/class-head";
import { ClassCode } from "@/components/classes/class-code";
import { RefreshOnLive } from "@/components/classes/live";
import { ClassTabs } from "@/components/classes/class-tabs";
import { buttonVariants } from "@/components/ui/button";
import { longDate } from "@/lib/relative-time";
import { startClassMeetingAction } from "@/server/actions/classes";
import { classEndsOn } from "@/server/classes/leaving";
import { classForMember, classLink, inMeetingNow } from "@/server/classes/service";
import { db } from "@/server/db";
import { hasLessons } from "@/server/replay/service";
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
  const [owner, live, meeting, student, ends, lessons] = await Promise.all([
    db().user.findUnique({ where: { id: c.ownerId }, select: { name: true } }),
    inMeetingNow(c.meetingId),
    c.meetingId
      ? db().meeting.findUnique({
          where: { id: c.meetingId },
          select: {
            id: true,
            code: true,
            status: true,
            board: { select: { editedAt: true } },
            days: { select: { id: true }, take: 1 },
          },
        })
      : null,
    db().classMember.findFirst({
      where: { classId: c.id, role: "student", state: "active" },
      select: { id: true },
    }),
    classEndsOn(c.id),
    hasLessons(c.meetingId, teacher),
  ]);
  const archived = Boolean(c.archivedAt);
  const action = archived ? null : teacher ? (
    <SteadyForm action={startClassMeetingAction.bind(null, c.id)}>
      {live > 0 ? (
        <button type="submit" className={buttonVariants({ size: "lg" })}>
          Join class meeting
        </button>
      ) : (
        <StartMeeting />
      )}
    </SteadyForm>
  ) : live > 0 && meeting?.status === "scheduled" ? (
    <a href={`/m/${meeting.code}`} className={buttonVariants({ size: "lg" })}>
      Join class meeting
    </a>
  ) : null;
  return (
    <div className="space-y-6">
      <RefreshOnLive />
      <ClassHead
        id={c.id}
        name={c.name}
        line={[c.section, teacher && c.ownerId === user.id ? null : owner?.name]
          .filter(Boolean)
          .join(", ")}
        action={action}
        live={live > 0}
        notices={
          <>
            {ends ? (
              <p role="status" className="rounded-md bg-warning-subtle px-3 py-2 text-sm">
                This class and everything in it will be deleted on{" "}
                {longDate(ends, user.timeZone ?? "UTC")}, because nobody will be teaching it any
                more. To keep your own work and grades,{" "}
                <Link href="/settings/privacy" className="font-medium underline">
                  download your data
                </Link>{" "}
                before then.
              </p>
            ) : null}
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
            {meeting && (meeting.days.length > 0 || meeting.board?.editedAt) ? (
              <Link
                href={`/meetings/${meeting.id}`}
                className="inline-flex min-h-11 items-center gap-2 font-medium text-accent hover:underline"
              >
                <AppIcon name="boards" size={20} />
                {meeting.board?.editedAt
                  ? "Whiteboard and notes from class meetings"
                  : "Notes from class meetings"}
              </Link>
            ) : null}
          </>
        }
      />
      <ClassTabs classId={c.id} teacher={teacher} lessons={lessons} />
      <ClassIntro
        id={c.id}
        description={c.description}
        action={action}
        code={
          teacher && !archived ? <ClassCode code={c.code} link={classLink(c.code)} /> : undefined
        }
        settled={student !== null}
        live={live > 0}
      />
      {children}
    </div>
  );
}
