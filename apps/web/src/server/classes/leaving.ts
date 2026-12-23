import "server-only";
import { DELETION_GRACE_DAYS } from "../account";
import { db } from "../db";

/** A class lives on when its owner goes, if one of its other teachers can take it over. */
const OTHER_TEACHER = { role: "coteacher", state: "active" } as const;

/** What happens to each class someone owns when they delete their account, for the page before it. */
export async function classesWithout(userId: string) {
  const owned = await db().classroom.findMany({
    where: { ownerId: userId },
    orderBy: { name: "asc" },
    take: 200,
    select: {
      id: true,
      name: true,
      members: {
        where: OTHER_TEACHER,
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { user: { select: { name: true } } },
      },
    },
  });
  const students = await db().classMember.groupBy({
    by: ["classId"],
    where: { classId: { in: owned.map((c) => c.id) }, role: "student", state: "active" },
    _count: true,
  });
  const count = new Map(students.map((s) => [s.classId, s._count]));
  return owned.map((c) => ({
    id: c.id,
    name: c.name,
    students: count.get(c.id) ?? 0,
    /** Who gets it. Null when it is deleted, with everyone's work and grades. */
    next: c.members[0]?.user.name ?? null,
  }));
}

/** The day a class is deleted because its owner is going and nobody else teaches it, or null. */
export async function classEndsOn(classId: string): Promise<Date | null> {
  const c = await db().classroom.findUnique({
    where: { id: classId },
    select: {
      owner: { select: { deletionRequestedAt: true } },
      members: { where: OTHER_TEACHER, take: 1, select: { id: true } },
    },
  });
  if (!c?.owner.deletionRequestedAt || c.members.length > 0) return null;
  return new Date(c.owner.deletionRequestedAt.getTime() + DELETION_GRACE_DAYS * 86_400_000);
}
