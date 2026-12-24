import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/icons";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { buttonVariants } from "@/components/ui/button";
import { ShareLesson } from "@/components/classes/share-lesson";
import { AddMaterial } from "@/components/classes/material-forms";
import {
  addBoardAction,
  addLinkAction,
  deleteMaterialAction,
  newMaterialBoardAction,
} from "@/server/actions/classes";
import { dueText, statusTone, whenText } from "@/server/assignments/format";
import { workStatus, type SubmissionState } from "@/server/assignments/rules";
import { listAssignments } from "@/server/assignments/service";
import { ALLOWED_TEXT, MAX_FILE_BYTES } from "@/server/classes/files";
import { classForMember, materials } from "@/server/classes/service";
import { lessonToShare } from "@/server/classes/lesson";
import { db } from "@/server/db";
import { canInClass } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Classwork" };

function size(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Classwork: assignments (ASG-01) first, then files, links and whiteboards (CLS-05). */
export default async function ClassworkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ topic?: string | string[] }>;
}) {
  const { user } = await requireActiveUser();
  const [{ id }, { topic: wanted }] = await Promise.all([params, searchParams]);
  const view = await classForMember(id, user.id);
  if (!view) notFound();
  const { classroom: c, role } = view;
  const canAdd = canInClass(
    {
      role,
      archived: Boolean(c.archivedAt),
      settings: { studentsCanPost: c.studentsCanPost, studentsCanComment: c.studentsCanComment },
    },
    "add_material",
  ).allowed;
  const teacher = role !== "student";
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const [items, boards, everything, studentCount, lesson] = await Promise.all([
    materials(c.id),
    canAdd
      ? db().board.findMany({
          where: { ownerId: user.id, meetingId: null },
          orderBy: { updatedAt: "desc" },
          select: { id: true, title: true },
          take: 100,
        })
      : [],
    listAssignments(c.id, role),
    teacher
      ? db().classMember.count({ where: { classId: c.id, role: "student", state: "active" } })
      : 0,
    canAdd ? lessonToShare(c.id) : null,
  ]);
  const topics = [...new Set(everything.flatMap((a) => a.topic ?? []))].sort((a, b) =>
    a.localeCompare(b),
  );
  const topic = topics.find((t) => t === wanted) ?? null;
  const assignments = topic ? everything.filter((a) => a.topic === topic) : everything;
  // What is due next comes first; what is over follows, newest first.
  const due = (a: (typeof assignments)[number]) => a.dueAt?.getTime() ?? Infinity;
  const sections = [
    {
      title: "Coming up",
      work: assignments.filter((a) => due(a) >= now.getTime()).sort((a, b) => due(a) - due(b) || 0),
    },
    {
      title: "Past",
      work: assignments.filter((a) => due(a) < now.getTime()).sort((a, b) => due(b) - due(a)),
    },
  ].filter((s) => s.work.length > 0);
  const canAssign = teacher && !c.archivedAt;
  return (
    <div className="max-w-2xl space-y-8">
      <section aria-labelledby="asg-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="asg-h" className="text-lg font-semibold tracking-tight">
            Assignments
          </h2>
          {canAssign ? (
            <Link href={`/classes/${c.id}/assignments/new`} className={buttonVariants()}>
              Create assignment
            </Link>
          ) : null}
        </div>
        {topics.length > 0 ? (
          <nav aria-label="Topics" className="mt-3 flex flex-wrap gap-2">
            {[null, ...topics].map((t) => (
              <Link
                key={t ?? ""}
                href={`/classes/${c.id}/classwork${t ? `?topic=${encodeURIComponent(t)}` : ""}`}
                aria-current={t === topic ? "true" : undefined}
                className={`flex min-h-11 items-center rounded-lg px-3.5 font-medium wrap-anywhere ${t === topic ? "bg-accent-subtle text-accent" : "bg-surface text-text-2 hover:text-text"}`}
              >
                {t ?? "All topics"}
              </Link>
            ))}
          </nav>
        ) : null}
        {assignments.length === 0 ? (
          <p className="mt-1 text-text-2">No assignments yet.</p>
        ) : (
          sections.map(({ title, work }) => (
            <div key={title} className="mt-3">
              {sections.length > 1 ? <h3 className="font-medium text-text-2">{title}</h3> : null}
              <ul className="mt-2 divide-y divide-border-subtle">
                {work.map((a) => {
                  const mine = a.submissions.find((s) => s.studentId === user.id) ?? null;
                  const handedIn = a.submissions.filter((s) => s.state !== "draft").length;
                  const toGrade =
                    a.points === null
                      ? 0
                      : a.submissions.filter((s) => s.state === "turned_in").length;
                  const status = statusTone(
                    workStatus(
                      a,
                      mine ? { ...mine, state: mine.state as SubmissionState } : null,
                      now,
                    ),
                    a.points !== null,
                  );
                  return (
                    <li key={a.id} className="py-1">
                      <Link
                        href={`/classes/${c.id}/assignments/${a.id}`}
                        className="-mx-3 flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium wrap-anywhere">{a.title}</span>
                          <span className="block text-sm text-text-2">
                            {dueText(a.dueAt, timeZone)}
                            {a.points ? `. ${a.points} points` : ". Not graded"}
                            {a.quiz ? ". Quiz" : ""}
                            {a.topic && !topic ? `. ${a.topic}` : ""}
                            {a.publishedAt
                              ? ""
                              : a.publishAt
                                ? `. Your class gets it ${whenText(a.publishAt, timeZone)}`
                                : ". Saved for later, only you see it"}
                          </span>
                        </span>
                        {teacher ? (
                          <span className="shrink-0 text-right text-sm text-text-2 tabular-nums">
                            {toGrade > 0 ? (
                              <span className="block font-semibold text-accent">
                                {toGrade} to grade
                              </span>
                            ) : null}
                            <span className="block">
                              {handedIn} of {studentCount} turned in
                            </span>
                          </span>
                        ) : (
                          <span className={`shrink-0 text-sm font-medium ${status.className}`}>
                            {status.text}
                          </span>
                        )}
                        <AppIcon name="chevronRight" className="text-muted" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>
      {canAdd ? (
        <AddMaterial
          classId={c.id}
          addLink={addLinkAction.bind(null, c.id)}
          addBoard={addBoardAction.bind(null, c.id)}
          newBoard={newMaterialBoardAction.bind(null, c.id)}
          boards={boards}
          allowedText={ALLOWED_TEXT}
          maxMb={MAX_FILE_BYTES / 1024 / 1024}
        />
      ) : null}
      {lesson ? <ShareLesson classId={c.id} className={c.name} offer={lesson} /> : null}
      <section aria-labelledby="mat-h">
        <h2 id="mat-h" className="text-lg font-semibold tracking-tight">
          Materials
        </h2>
        {items.length === 0 ? (
          <p className="mt-1 text-text-2">No materials yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border-subtle">
            {items.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0 wrap-anywhere">
                  {m.kind === "file" && m.file ? (
                    <a href={`/api/files/${m.file.id}`} className="font-medium hover:underline">
                      {m.title}
                    </a>
                  ) : m.kind === "board" && m.board ? (
                    <Link href={`/boards/${m.board.id}`} className="font-medium hover:underline">
                      {m.title}
                    </Link>
                  ) : m.url ? (
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="font-medium hover:underline"
                    >
                      {m.title}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <span className="font-medium">{m.title}</span>
                  )}
                  <p className="text-sm text-text-2">
                    {m.kind === "file" && m.file
                      ? `File, ${size(m.file.sizeBytes)}. `
                      : m.kind === "board"
                        ? `Whiteboard${role === "student" ? ", view only" : ""}. `
                        : m.url
                          ? `Link to ${new URL(m.url).hostname}. `
                          : ""}
                    Added by {m.author.name}
                  </p>
                </div>
                {canAdd ? (
                  <ConfirmDelete
                    action={deleteMaterialAction.bind(null, c.id, m.id)}
                    label={`Remove ${m.title}`}
                    question={`Remove "${m.title}" for the whole class?`}
                    verb="Remove"
                    doing="Removing"
                    failure="It was not removed."
                    className="grid size-11 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                  >
                    <AppIcon name="trash" size={18} />
                  </ConfirmDelete>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {items.some((m) => m.file && m.file.scan !== "clean") ? (
          <p className="mt-2 text-xs text-muted">
            Not every file here was checked for viruses. Open only files from people you trust.
          </p>
        ) : null}
      </section>
    </div>
  );
}
