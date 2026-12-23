import "server-only";
import { whoIsHere } from "../calls/presence";
import { db } from "../db";
import { notify } from "../notify/service";
import { consume } from "../rate";

export type LiveClass = { id: string; name: string; code: string };
/** For our own use: who is there, by their place in the meeting, and since when. */
export type LiveNow = LiveClass & { ids: string[]; since: number };

/** A person's classes that are meeting at this moment, asked of the media server itself. */
export async function liveClassesFor(userId: string, now = new Date()): Promise<LiveClass[]> {
  return (await liveNowFor(userId, now)).map(({ id, name, code }) => ({ id, name, code }));
}

export async function liveNowFor(userId: string, now = new Date()): Promise<LiveNow[]> {
  const rows = await db().classroom.findMany({
    where: {
      archivedAt: null,
      members: { some: { userId, state: "active" } },
      meeting: {
        status: "scheduled",
        // Someone went in lately. Only then is it worth asking who is still there.
        attendees: {
          some: {
            state: "admitted",
            updatedAt: { gte: new Date(now.getTime() - 8 * 3_600_000) },
          },
        },
      },
    },
    take: 20,
    select: {
      id: true,
      name: true,
      meeting: { select: { id: true, code: true, breakoutCount: true } },
    },
  });
  const here = await Promise.all(rows.map((c) => whoIsHere(c.meeting!).catch(() => null)));
  return rows.flatMap((c, i) =>
    here[i]?.people
      ? [
          {
            id: c.id,
            name: c.name,
            code: c.meeting!.code,
            ids: here[i].ids,
            since: here[i].since,
          },
        ]
      : [],
  );
}

/** A teacher opened the class meeting: everyone in the class hears it, once for each lesson. */
export async function tellClass(meetingId: string, code: string, teacherId: string) {
  const c = await db().classroom.findFirst({
    where: { meetingId, archivedAt: null },
    select: {
      name: true,
      members: { where: { state: "active" }, select: { userId: true } },
    },
  });
  if (!c || !(await consume(`class-live:${meetingId}`, 1, 45 * 60))) return;
  await notify(
    c.members.map((m) => m.userId),
    {
      type: "class_live",
      title: `${c.name} is meeting now`,
      href: `/m/${code}`,
      actorId: teacherId,
    },
  );
}
