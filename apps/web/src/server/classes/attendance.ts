import "server-only";
import type { Classroom } from "@/generated/prisma/client";
import { db } from "../db";

const DAYS = 400;

/**
 * Who came to the class meeting on which day (D-083). It comes from the days that are kept for
 * every meeting anyway: no times, and not how long somebody stayed. Only people who are students
 * now are listed. A day counts once a teacher or a student was there.
 */
export async function attendance(c: Pick<Classroom, "id" | "meetingId">) {
  const [students, visits] = await Promise.all([
    db().classMember.findMany({
      where: { classId: c.id, role: "student", state: "active" },
      select: { createdAt: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: { user: { name: "asc" } },
      take: 1000,
    }),
    c.meetingId
      ? db().meetingVisit.findMany({
          where: { meetingId: c.meetingId },
          select: { userId: true, day: true },
          orderBy: { day: "desc" },
          take: 200_000,
        })
      : [],
  ]);
  const there = new Set(visits.map((v) => `${v.userId} ${v.day}`));
  // Newest first, as people look for the last lesson.
  const days = [...new Set(visits.map((v) => v.day))].slice(0, DAYS);
  return {
    days,
    students: students.map(({ user, createdAt }) => {
      const joined = createdAt.toISOString().slice(0, 10);
      const came = days.map((d) => there.has(`${user.id} ${d}`));
      // Lessons from before they were in the class are not held against them.
      const could = days.map((d, i) => came[i]! || d >= joined);
      return { ...user, came, could };
    }),
  };
}
