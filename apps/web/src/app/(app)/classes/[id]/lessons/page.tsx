import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonList } from "@/components/lesson/lesson-list";
import { classForMember } from "@/server/classes/service";
import { lessonsOf } from "@/server/replay/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Lessons" };

/** The class's lessons to go through again (D-096). */
export default async function LessonsPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const view = await classForMember((await params).id, user.id);
  if (!view) notFound();
  const lessons = await lessonsOf(view.classroom.meetingId, user.id);
  return (
    <section aria-labelledby="lessons-h" className="max-w-2xl">
      <h2 id="lessons-h" className="text-lg font-semibold tracking-tight">
        Lessons
      </h2>
      {lessons.length === 0 ? (
        <p className="mt-1 text-text-2">
          {view.role === "student"
            ? "No lessons yet."
            : "No lessons yet. In a class meeting, choose More, then Lesson replay."}
        </p>
      ) : (
        <div className="mt-3">
          <LessonList lessons={lessons} timeZone={user.timeZone ?? "UTC"} />
        </div>
      )}
    </section>
  );
}
