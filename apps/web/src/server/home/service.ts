import { clock, dayWord } from "@/lib/relative-time";
import { keptBoard } from "../boards/service";
import { missedCalls } from "../direct-calls/service";
import "server-only";
import { calendarFor } from "../calendar/service";
import { db } from "../db";
import { lobbyList } from "../calls/attendees";
import { upcomingFor } from "../meetings/service";
import { utcToZoned, zonedToUtc } from "../meetings/time";
import { mayTurnIn } from "../assignments/rules";
import { dueMoment } from "../meetings/notebook-rules";
import { openTodosFor } from "../meetings/notebook";
import { waitingForGrade, classNews, listClasses, type ClassNews } from "../classes/service";
import type { ClassItem } from "@/components/classes/class-row";
import { whoIsHere } from "../calls/presence";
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
  /** People at the door of a meeting this person hosts. */
  waiting: string[];
  /** The whiteboard this meeting keeps, for its host. */
  board: { id: string; editedAt: string } | null;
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
  kind: "grade" | "due" | "late" | "message" | "todo" | "call";
  title: string;
  detail: string;
  href: string;
  /** Set when the time matters, so the page can say "today" or "in 2 days". */
  at: string | null;
  /** Set for a to-do, which is ticked off right here. */
  todo?: { id: string; late: boolean };
  /** Set for a missed call: who to call back. Not for under-18s. */
  callBack?: string;
};

export type HomeData = {
  next: NextUp | null;
  /** When this answer stops being true: the next meeting ended or the day did. */
  staleAt: string;
  today: DayItem[];
  tomorrow: DayItem[];
  needs: Need[];
  people: Person[];
  classes: ClassItem[];
  news: Map<string, ClassNews>;
  boards: { id: string; title: string; editedAt: string; drawn: boolean }[];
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

  const [upcoming, events, due, grading, unread, people, boards, classList, news, todos, missed] =
    await Promise.all([
      upcomingFor(me, now),
      calendarFor(me, dayStart, dayAfter),
      // A student's own open work: due within a week, or up to two weeks late and still accepted.
      prisma.assignment.findMany({
        where: {
          publishedAt: { not: null },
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
      waitingForGrade(me.id, 20),
      prisma.$queryRaw<{ id: string; name: string; otherId: string }[]>`
      SELECT c.id, u.name, u.id AS "otherId"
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
      // A child rings a teacher from the class or a conversation, not with one press on Home.
      me.isMinor ? [] : peopleFor(me),
      prisma.board.findMany({
        where: { ownerId: me.id, OR: [{ meetingId: null }, { editedAt: { not: null } }] },
        orderBy: { updatedAt: "desc" },
        take: 3,
        select: { id: true, title: true, editedAt: true, createdAt: true, sizeBytes: true },
      }),
      listClasses(me.id),
      classNews(me.id, now),
      openTodosFor(me),
      missedCalls(me.id, now),
    ]);

  // For under-18s, an invitation from outside their classes stays in the lists but is never
  // pushed to the top of the page.
  const known = me.isMinor
    ? await classmatesAmong(
        me.id,
        upcoming.map((m) => m.hostId),
      )
    : null;
  // A meeting started with one press is over once everyone has left, even if nobody ended it.
  const gone = new Set(
    (
      await Promise.all(
        upcoming
          .filter((m) => m.kind === "instant" && now.getTime() - m.start.getTime() > 10 * 60_000)
          .map(async (m) => ((await whoIsHere(m)).people === 0 ? m.id : null)),
      )
    ).filter((id) => id !== null),
  );
  const first = upcoming.find(
    (m) => !gone.has(m.id) && !m.away && (m.isHost || !known || known.has(m.hostId)),
  );
  const [kept, atDoor] = first?.isHost
    ? await Promise.all([keptBoard(first.id), lobbyList(first.id)])
    : [null, []];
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
        // Someone who knocked an hour ago and closed the page is not standing there.
        waiting: atDoor
          .filter((w) => now.getTime() - w.updatedAt.getTime() < 3_600_000)
          .map((w) => w.displayName),
        board: kept,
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
    ...missed.map((c) => ({
      key: `call:${c.callerId}`,
      kind: "call" as const,
      title: c.name,
      // What someone wrote is never put in front of a child without opening the conversation.
      detail:
        c.note && !me.isMinor
          ? `Missed call. ${c.note}`
          : `Missed call ${dayWord(c.at, now, timeZone)}, ${clock(c.at, timeZone)}`,
      href: c.conversationId ? `/messages/${c.conversationId}` : "/messages",
      at: null,
      callBack: me.isMinor ? undefined : c.callerId,
    })),
    ...unread
      .filter((c) => !missed.some((m) => m.callerId === c.otherId))
      .map((c) => ({
        key: `message:${c.id}`,
        kind: "message" as const,
        title: `New message from ${c.name}`,
        detail: "",
        href: `/messages/${c.id}`,
        at: null,
      })),
    ...todos.map((t) => {
      const due = t.dueOn ? dueMoment(t.dueOn, timeZone) : null;
      return {
        key: `todo:${t.id}`,
        kind: "todo" as const,
        title: t.text,
        detail: t.day.meeting.title,
        href: t.mayOpen ? `/meetings/${t.day.meeting.id}` : "",
        at: due?.toISOString() ?? null,
        todo: { id: t.id, late: due !== null && due < now },
      };
    }),
    ...grading.map((a) => ({
      ...need("grade", { ...a, classroom: { id: a.classId } }, a.className, null),
      title: `${a.count} to grade: ${a.title}`,
    })),
    ...open
      .filter((a) => a.dueAt! >= now)
      .map((a) => need("due", a, a.classroom.name, a.dueAt!.toISOString())),
  ];

  // What is late, then who is waiting, then today, then grading, then the days after.
  const rank = (n: Need) => {
    if (n.kind === "call") return 0.5;
    if (n.kind === "message") return 1;
    if (n.kind === "grade") return 3;
    if (!n.at) return 5;
    const at = new Date(n.at);
    return at < now ? 0 : at < tomorrowStart ? 2 : 4;
  };
  needs.sort((a, b) => rank(a) - rank(b) || (a.at ?? "").localeCompare(b.at ?? ""));

  return {
    next,
    staleAt: (next && new Date(next.end) < tomorrowStart
      ? new Date(next.end)
      : tomorrowStart
    ).toISOString(),
    today: todayItems,
    tomorrow: day(tomorrowStart, dayAfter),
    needs,
    people,
    classes: classList.filter((c) => !c.archived && !c.pending),
    news,
    boards: boards.map((b) => ({
      id: b.id,
      title: b.title,
      drawn: b.sizeBytes > 0,
      editedAt: (b.editedAt ?? b.createdAt).toISOString(),
    })),
    isNew:
      !next &&
      missed.length === 0 &&
      events.length === 0 &&
      people.length === 0 &&
      boards.length === 0 &&
      classList.length === 0,
  };
}

export async function classmatesAmong(meId: string, ids: string[]): Promise<Set<string>> {
  const rows = await db().classMember.findMany({
    where: {
      userId: { in: ids },
      state: "active",
      classroom: { archivedAt: null, members: { some: { userId: meId, state: "active" } } },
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
