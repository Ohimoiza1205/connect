import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/icons";
import { LessonMenu } from "@/components/lesson/lesson-menu";
import { LessonPlayer } from "@/components/lesson/lesson-player";
import { LookForLesson } from "@/components/lesson/look-for-lesson";
import { describeDay } from "@/server/meetings/format";
import { lessonForViewer, marksOf, wordsOf } from "@/server/replay/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Lesson replay" };

/** One lesson to go through again (D-095). Who may is decided again for every part of it. */
export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const lesson = await lessonForViewer((await params).id, user.id);
  if (!lesson) notFound();
  const zone = user.timeZone ?? "UTC";
  const when = `${describeDay(lesson.startedAt, zone)}, ${lesson.author.name}`;
  const c = lesson.meeting.classroom;
  const back = c
    ? { href: `/classes/${c.id}/lessons`, label: c.name }
    : { href: `/meetings/${lesson.meetingId}`, label: "the meeting" };
  const own = lesson.voices.find((v) => v.userId === user.id);
  const menu = (
    <LessonMenu
      id={lesson.id}
      title={lesson.title}
      back={back.href}
      shared={lesson.sharedAt !== null}
      audience={c ? c.name : "people of this meeting"}
      rights={lesson.rights}
      ready={lesson.state === "ready"}
      voices={(lesson.rights.manage ? lesson.voices : own ? [own] : [])
        .filter((v) => lesson.state !== "ready" || v.sizeBytes > 0)
        .map((v) => ({ id: v.id, name: v.user.name, mine: v.userId === user.id }))}
    />
  );
  if (!lesson.rights.view || lesson.state !== "ready") {
    const failed = lesson.state === "failed";
    const text = failed
      ? "This lesson could not be saved."
      : lesson.state === "live"
        ? "This lesson is still going on."
        : lesson.state === "ready"
          ? "This lesson cannot be opened right now."
          : "Getting the replay ready";
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
        <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{lesson.title}</h1>
        <p role="status" className="text-text-2">
          {text}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={back.href}
            className="-ml-1 inline-flex h-11 items-center gap-1 font-medium text-accent hover:underline"
          >
            <AppIcon name="chevronLeft" />
            Back
          </Link>
          {menu}
        </div>
        {failed || lesson.state === "ready" ? null : <LookForLesson />}
      </div>
    );
  }
  const [{ words, loud }, marks] = await Promise.all([
    wordsOf(lesson),
    marksOf(lesson.id, user.id),
  ]);
  const voices = lesson.voices
    .filter((v) => v.sizeBytes > 0)
    .sort((a, b) => Number(b.userId === lesson.authorId) - Number(a.userId === lesson.authorId))
    .map((v) => v.id);
  return (
    <LessonPlayer
      key={voices.join()}
      lesson={{
        id: lesson.id,
        title: lesson.title,
        when,
        teacher: lesson.author.name,
        durationMs: lesson.durationMs,
        voices,
        loud: voices.map((v) => loud[v] ?? ""),
        words,
        marks,
        back,
      }}
    >
      {menu}
    </LessonPlayer>
  );
}
