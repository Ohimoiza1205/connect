import "server-only";
import { calendarFor } from "../calendar/service";
import { db } from "../db";
import { upcomingFor } from "../meetings/service";
import { utcToZoned, zonedToUtc } from "../meetings/time";
import { mayTurnIn } from "../assignments/rules";
import { peopleFor, type Person } from "./people";

const DAY = 86_400_000;

export type NextUp = {
  title: string;
  start: string;
  end: string;
  code: string;
  href: string;
  isHost: boolean;
  hostName: string;
  instant: boolean;
};

export type DayItem = {
  key: string;
  kind: "meeting" | "due";
  title: string;
  detail: string;
  href: string;
  start: string;
  end: string | null;
};

export type Need = {
  key: string;
  kind: "grade" | "due" | "late" | "message";
  title: string;
  detail: string;
  href: string;
  /** Set when the time matters, so the page can say "today" or "in 2 days". */
  at: string | null;
};

export type HomeData = {
  next: NextUp | null;
  today: DayItem[];
  tomorrow: DayItem[];
  needs: Need[];
  people: Person[];
  boards: { id: string; title: string; editedAt: string }[];
  /** Nothing here yet: show the ways to begin instead of empty lists. */
  isNew: boolean;
};

type Me = { id: string; email: string; isMinor?: boolean | null; timeZone?: string | null };

/** Everything on Home, for one person and one moment. */
export async function homeFor(me: Me, now = new Date()): Promise<HomeData> {
  const prisma = db();
  const timeZone = me.timeZone ?? "UTC";
  const today = utcToZoned(now, timeZone).date;
  const plus = (n: number) => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return zonedToUtc(d.toISOString().slice(0, 10), "00:00", timeZone)!;
  };
  const [dayStart, tomorrowStart, dayAfter] = [plus(0), plus(1), plus(2)];

  const [upcoming, events, due, grading, unread, people, boards, classes] = await Promise.all([
    upcomingFor(me, now),
    calendarFor(me, dayStart, dayAfter),
    // A student's own open work: due within a week, or up to two weeks late and still accepted.
    prisma.assignment.findMany({
      where: {
        dueAt: { gte: new Date(now.getTime() - 14 * DAY), lt: new Date(now.getTime() + 7 * DAY) },
        classroom: {
          archivedAt: null,
          members: { some: { userId: me.id, state: "active", role: "student" } },
        },
        submissions: { none: { studentId: me.id, state: { not: "draft" } } },
      },
      select: {
        id: true,
        title: true,
        dueAt: true,
        allowLate: true,
        classroom: { select: { id: true, name: true } },
      },
      orderBy: { dueAt: "asc" },
      take: 20,
    }),
    // Work waiting for this teacher, counted per assignment.
    prisma.assignment.findMany({
      where: {
        classroom: {
          archivedAt: null,
          members: { some: { userId: me.id, state: "active", role: { not: "student" } } },
        },
        submissions: { some: { state: "turned_in" } },
      },
      select: {
        id: true,
        title: true,
        classroom: { select: { id: true, name: true } },
        _count: { select: { submissions: { where: { state: "turned_in" } } } },
      },
      orderBy: { dueAt: "asc" },
      take: 20,
    }),
    prisma.$queryRaw<{ id: string; name: string }[]>`
      SELECT c.id, u.name
      FROM "conversation_member" me
      JOIN "conversation" c ON c.id = me."conversationId"
      JOIN "conversation_member" o ON o."conversationId" = c.id AND o."userId" <> me."userId"
      JOIN "user" u ON u.id = o."userId"
      WHERE me."userId" = ${me.id}
        AND EXISTS (
          SELECT 1 FROM "direct_message" d
          WHERE d."conversationId" = c.id AND d."authorId" <> ${me.id}
            AND (me."lastReadAt" IS NULL OR d."createdAt" > me."lastReadAt")
        )
      ORDER BY c."lastMessageAt" DESC
      LIMIT 3`,
    peopleFor(me),
    prisma.board.findMany({
      where: { ownerId: me.id },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: { id: true, title: true, editedAt: true, createdAt: true },
    }),
    prisma.classMember.count({ where: { userId: me.id } }),
  ]);

  // For under-18s, an invitation from outside their classes stays in the lists but is never
  // pushed to the top of the page.
  const known = me.isMinor
    ? await classmatesAmong(
        me.id,
        upcoming.map((m) => m.hostId),
      )
    : null;
  const first = upcoming.find((m) => m.isHost || !known || known.has(m.hostId));
  const next: NextUp | null = first
    ? {
        title: first.title,
        start: first.start.toISOString(),
        end: new Date(first.start.getTime() + first.durationMin * 60_000).toISOString(),
        code: first.code,
        href: `/meetings/${first.id}`,
        isHost: first.isHost,
        hostName: first.hostName,
        instant: first.kind === "instant",
      }
    : null;

  const day = (from: Date, to: Date): DayItem[] =>
    events
      .filter((e) => e.start >= from && e.start < to)
      .map((e) => ({
        key: e.key,
        kind: e.kind,
        title: e.title,
        detail: e.detail,
        href: e.href,
        start: e.start.toISOString(),
        end: e.end?.toISOString() ?? null,
      }));
  // A meeting that began before midnight and is still on belongs to today.
  const todayItems = day(new Date(0), tomorrowStart);

  const open = due.filter((a) => mayTurnIn({ ...a, points: null }, now));
  const needs: Need[] = [
    ...open
      .filter((a) => a.dueAt! < now)
      .map((a) => need("late", a, a.classroom.name, a.dueAt!.toISOString())),
    ...unread.map((c) => ({
      key: `message:${c.id}`,
      kind: "message" as const,
      title: `New message from ${c.name}`,
      detail: "",
      href: `/messages/${c.id}`,
      at: null,
    })),
    ...grading.map((a) => ({
      ...need("grade", a, a.classroom.name, null),
      title: `${a._count.submissions} to grade: ${a.title}`,
    })),
    ...open
      .filter((a) => a.dueAt! >= now)
      .map((a) => need("due", a, a.classroom.name, a.dueAt!.toISOString())),
  ];

  return {
    next,
    today: todayItems,
    tomorrow: day(tomorrowStart, dayAfter),
    needs,
    people,
    boards: boards.map((b) => ({
      id: b.id,
      title: b.title,
      editedAt: (b.editedAt ?? b.createdAt).toISOString(),
    })),
    isNew: !next && events.length === 0 && people.length === 0 && boards.length === 0 && !classes,
  };
}

async function classmatesAmong(meId: string, ids: string[]): Promise<Set<string>> {
  const rows = await db().classMember.findMany({
    where: {
      userId: { in: ids },
      state: "active",
      classroom: { members: { some: { userId: meId, state: "active" } } },
    },
    select: { userId: true },
  });
  return new Set(rows.map((r) => r.userId));
}

function need(
  kind: Need["kind"],
  a: { id: string; title: string; classroom: { id: string } },
  detail: string,
  at: string | null,
): Need {
  return {
    key: `${kind}:${a.id}`,
    kind,
    title: a.title,
    detail,
    href: `/classes/${a.classroom.id}/assignments/${a.id}`,
    at,
  };
}
