import "server-only";
import { db } from "../db";

/** Ids of a class's active teachers (owner and co-teachers) or students. */
export async function classPeople(classId: string, who: "teachers" | "students" | "everyone") {
  const rows = await db().classMember.findMany({
    where: {
      classId,
      state: "active",
      ...(who === "teachers"
        ? { role: { in: ["owner", "coteacher"] } }
        : who === "students"
          ? { role: "student" }
          : {}),
    },
    select: { userId: true },
    take: 5000,
  });
  return rows.map((r) => r.userId);
}
