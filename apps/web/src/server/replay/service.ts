import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { blockBetween } from "../messages/service";
import { replayRights, type ReplayRights } from "../policy";
import type { ClassRole } from "../policy";
import { buildLesson, tellWhenShared } from "./build";
import { MAX_MARKS } from "./live";

/** Opening, listing and deleting lesson replays (D-096). Who may is decided in policy/replay.ts. */

const ID = /^[0-9a-f-]{36}$/;
const HEAD = {
  id: true,
  title: true,
  day: true,
  startedAt: true,
  state: true,
  durationMs: true,
  sharedAt: true,
  authorId: true,
  author: { select: { name: true, status: true } },
  meetingId: true,
} as const;

export async function lessonForViewer(id: string, userId: string) {
  if (!ID.test(id)) return null;
  const r = await db().lessonReplay.findUnique({
    where: { id },
    select: {
      ...HEAD,
      meeting: {
        select: {
          hostId: true,
          closedUntil: true,
          classroom: {
            select: {
              id: true,
              name: true,
              members: { where: { userId, state: "active" }, select: { role: true } },
            },
          },
          visits: { where: { userId }, select: { day: true }, take: 1 },
          attendees: { where: { userId }, select: { state: true } },
        },
      },
      people: { where: { userId }, select: { userId: true } },
      voices: {
        select: { id: true, userId: true, sizeBytes: true, user: { select: { name: true } } },
        orderBy: { agreedAt: "asc" },
      },
    },
  });
  if (!r) return null;
  const m = r.meeting;
  const isAuthor = r.authorId === userId;
  const rights = replayRights({
    isAuthor,
    authorActive: r.author.status === "active",
    shared: r.sharedAt !== null,
    ready: r.state === "ready",
    closed: Boolean(m.closedUntil && m.closedUntil > new Date()),
    classRole: m.classroom ? ((m.classroom.members[0]?.role as ClassRole) ?? null) : undefined,
    isHost: m.hostId === userId,
    wasThere:
      r.people.length > 0 &&
      // Taken away again when somebody loses their place in a meeting.
      m.visits.length > 0 &&
      !m.attendees.some((a) => ["removed", "ask", "denied"].includes(a.state)),
    blocked: !m.classroom && !isAuthor && (await blockBetween(r.authorId, userId)),
  });
  return rights.view || rights.manage || rights.remove ? { ...r, rights } : null;
}
export type OpenLesson = NonNullable<Awaited<ReturnType<typeof lessonForViewer>>>;

/** Ready to be opened by this person, or null. Every byte of a lesson is asked for through this. */
export async function openedLesson(id: string, userId: string) {
  const r = await lessonForViewer(id, userId);
  return r?.rights.view && r.state === "ready" ? r : null;
}

export type LessonRow = {
  id: string;
  title: string;
  startedAt: string;
  durationMs: number;
  state: "live" | "making" | "ready" | "failed";
  shared: boolean;
  by: string;
  rights: ReplayRights;
};

/** The lessons of one meeting or class this person may see, newest first. */
export async function lessonsOf(meetingId: string | null, userId: string): Promise<LessonRow[]> {
  if (!meetingId) return [];
  const rows = await db().lessonReplay.findMany({
    where: { meetingId },
    select: { id: true },
    orderBy: { startedAt: "desc" },
    take: 60,
  });
  const all = await Promise.all(rows.map((r) => lessonForViewer(r.id, userId)));
  return all.flatMap((r) =>
    r
      ? [
          {
            id: r.id,
            title: r.title,
            startedAt: r.startedAt.toISOString(),
            durationMs: r.durationMs,
            state: (r.state === "ending" ? "making" : r.state) as LessonRow["state"],
            shared: r.sharedAt !== null,
            by: r.author.name,
            rights: r.rights,
          },
        ]
      : [],
  );
}

/** Whether a class has lessons to show, for its tab. */
export async function hasLessons(meetingId: string | null, teacher: boolean): Promise<boolean> {
  if (!meetingId) return false;
  const one = await db().lessonReplay.findFirst({
    where: { meetingId, ...(teacher ? {} : { state: "ready", sharedAt: { not: null } }) },
    select: { id: true },
  });
  return one !== null;
}

/** What was said, by everyone whose voice is in it, in order. */
export async function wordsOf(lesson: OpenLesson) {
  const voices = await db().replayVoice.findMany({
    where: { replayId: lesson.id },
    select: { id: true, words: true, loud: true, user: { select: { name: true } } },
  });
  const words = voices
    .flatMap((v) =>
      (v.words as { t: number; text: string }[]).map((w) => ({
        t: Number(w.t) || 0,
        text: String(w.text),
        who: v.user.name,
      })),
    )
    .filter((w) => w.t <= lesson.durationMs)
    .sort((a, b) => a.t - b.t);
  return { words, loud: Object.fromEntries(voices.map((v) => [v.id, v.loud])) };
}

export async function boardData(replayId: string): Promise<Buffer> {
  const parts = await db().replayPart.findMany({
    where: { replayId, kind: "board" },
    orderBy: { seq: "asc" },
    select: { data: true },
  });
  return Buffer.concat(parts.map((p) => p.data));
}

export async function soundPieces(voiceId: string, from: number, to: number) {
  return db().replayPart.findMany({
    where: { voiceId, kind: "sound", seq: { gte: from, lte: to } },
    orderBy: { seq: "asc" },
    select: { seq: true, data: true },
  });
}

export async function deleteLesson(id: string) {
  await db().lessonReplay.deleteMany({ where: { id, state: { not: "live" } } });
}

/** Private: only the teachers and whoever kept it. Shared again, people are told the first time. */
export async function shareLesson(id: string, shared: boolean) {
  await db().lessonReplay.updateMany({
    where: { id },
    data: { sharedAt: shared ? new Date() : null },
  });
  const r = await db().lessonReplay.findUnique({ where: { id }, select: { state: true } });
  if (shared && r?.state === "ready") await tellWhenShared(id);
}

export async function renameLesson(id: string, title: string) {
  await db().lessonReplay.updateMany({ where: { id }, data: { title } });
}

/** Takes one voice out for good, its sound and its words. */
export async function takeVoiceOut(replayId: string, voiceId: string) {
  await db().$transaction(async (tx) => {
    const v = await tx.replayVoice.findFirst({
      where: { id: voiceId, replayId },
      select: { sizeBytes: true, replay: { select: { state: true } } },
    });
    if (!v) return;
    await tx.replayVoice.delete({ where: { id: voiceId } });
    if (v.replay.state === "ready")
      await tx.lessonReplay.updateMany({
        where: { id: replayId },
        data: { sizeBytes: { decrement: v.sizeBytes } },
      });
  });
}

/** Everything somebody's own voice is in, for their privacy page. */
export async function voicesOf(userId: string) {
  return db().replayVoice.findMany({
    where: { userId, replay: { authorId: { not: userId } } },
    select: {
      id: true,
      replay: {
        select: { id: true, title: true, startedAt: true, author: { select: { name: true } } },
      },
    },
    orderBy: { agreedAt: "desc" },
    take: 200,
  });
}

/** The browser that kept the lesson has sent everything: no need to wait for more. */
export async function lessonComplete(id: string, authorId: string): Promise<boolean> {
  const mine = await db().lessonReplay.count({ where: { id, authorId, state: "ending" } });
  if (mine === 0) return false;
  await buildLesson(id);
  return true;
}

export const marksOf = (replayId: string, userId: string) =>
  db().replayMark.findMany({
    where: { replayId, userId },
    orderBy: { atMs: "asc" },
    select: { id: true, atMs: true, note: true },
  });

export async function addMark(replayId: string, userId: string, atMs: number, note: string) {
  if ((await db().replayMark.count({ where: { replayId, userId } })) >= MAX_MARKS) return null;
  const id = randomUUID();
  await db().replayMark.create({ data: { id, replayId, userId, atMs, note } });
  return { id, atMs, note };
}
export const changeMark = (id: string, userId: string, note: string) =>
  db().replayMark.updateMany({ where: { id, userId }, data: { note } });
export const removeMark = (id: string, userId: string) =>
  db().replayMark.deleteMany({ where: { id, userId } });
