import "server-only";
import { randomUUID } from "node:crypto";
import type { Meeting, Prisma } from "@/generated/prisma/client";
import { collabEnv } from "@/lib/env";
import { signInternal } from "../boards/token";
import { roomService } from "../calls/media";
import { roomName } from "../calls/rules";
import { USER_QUOTA_BYTES } from "../classes/files";
import { usedBytes } from "../classes/service";
import { db } from "../db";
import { notesDay } from "../meetings/notebook-rules";
import type { Series } from "../meetings/series";
import { errorText, log } from "../ops/log";

/**
 * Keeping a lesson while it goes on (D-096): the whiteboard's history, written down by the sync
 * server, and the voice of each person who said yes, sent by the browser of whoever keeps it.
 * Everyone is told before anything is kept (server/calls/recording.ts).
 */

export const MAX_REPLAY_MS = 3 * 60 * 60_000;
/** Silent for this long: that browser is gone, and nobody would press stop. */
const LOST_AFTER_MS = 3 * 60_000;
/** Afterwards the last sound may still be on its way. */
export const LATE_SOUND_MS = 2 * 60_000;
export const MAX_SOUND_PIECE = 512 * 1024;
/** Three hours at 32,000 bits a second is 43 MB. */
const MAX_VOICE_BYTES = 60 * 1024 * 1024;
export const MAX_VOICES = 12;
/** What must be free before a lesson is kept: about two hours of one voice and a full board. */
const ROOM_NEEDED = 40 * 1024 * 1024;
const MAX_PHRASES = 5000;

/**
 * How far the lesson is, in milliseconds. This clock stands still while it is paused, so in the
 * replay it goes straight on.
 */
export function lessonTime(
  r: { startedAt: Date; pausedAt: Date | null; pausedMs: number },
  now = Date.now(),
): number {
  return Math.max(0, (r.pausedAt?.getTime() ?? now) - r.startedAt.getTime() - r.pausedMs);
}

/** Has the sync server look again. False when it did not answer; it also looks when a board opens. */
export async function tellBoard(meetingId: string): Promise<boolean> {
  const env = collabEnv();
  const board = await db().board.findUnique({ where: { meetingId }, select: { id: true } });
  if (!env || !board) return true;
  const path = "/internal/replay";
  const { ts, mac } = signInternal(path, board.id, env.secret, Math.floor(Date.now() / 1000));
  try {
    const url = `${env.internalUrl}${path}?board=${encodeURIComponent(board.id)}&ts=${ts}&mac=${mac}`;
    const r = await fetch(url, { method: "POST", signal: AbortSignal.timeout(5000) });
    return r.ok;
  } catch (error) {
    log("warn", "replay_board_not_told", { error: errorText(error) });
    return false;
  }
}

export const hasRoomForLesson = async (userId: string) =>
  (await usedBytes(userId)) + ROOM_NEEDED <= USER_QUOTA_BYTES;

/** Everyone with an account who is in the main room of the call now was at this lesson. */
async function rememberPeople(meetingId: string, replayId: string) {
  const here = await roomService()?.listParticipants(roomName(meetingId, null));
  if (!here || here.length === 0) return;
  const places = await db().meetingAttendee.findMany({
    where: { meetingId, id: { in: here.map((p) => p.identity) }, userId: { not: null } },
    select: { userId: true },
  });
  await db().replayPerson.createMany({
    data: places.map((p) => ({ replayId, userId: p.userId! })),
    skipDuplicates: true,
  });
}

/** Someone comes into the main room while a lesson is kept. */
export async function cameToLesson(meetingId: string, userId: string) {
  await db().$executeRaw`
    INSERT INTO replay_person ("replayId", "userId")
    SELECT id, ${userId} FROM lesson_replay WHERE "meetingId" = ${meetingId} AND state = 'live'
    ON CONFLICT DO NOTHING`;
}

export type MyLesson = { id: string; voiceId: string; sinceMs: number };

/** The meeting is already claimed for this (recordingKind), so there is never a second one. */
export async function openLesson(
  meeting: Pick<Meeting, "id" | "title" | "kind"> &
    Series & { classroom?: { name?: string } | null },
  authorId: string,
): Promise<MyLesson> {
  const id = randomUUID();
  const voiceId = randomUUID();
  const now = new Date();
  await db().lessonReplay.create({
    data: {
      id,
      meetingId: meeting.id,
      authorId,
      title: meeting.classroom?.name ?? meeting.title,
      day: notesDay(meeting, now),
      startedAt: now,
      beatAt: now,
      sharedAt: now,
      voices: { create: { id: voiceId, userId: authorId } },
    },
  });
  await rememberPeople(meeting.id, id);
  await tellBoard(meeting.id);
  return { id, voiceId, sinceMs: Date.now() - now.getTime() };
}

/** For someone who comes in while a lesson is kept: their own part in it. */
export async function lessonFor(meetingId: string, userId: string | undefined) {
  if (!userId) return null;
  const r = await db().lessonReplay.findFirst({
    where: { meetingId, state: "live" },
    select: {
      id: true,
      authorId: true,
      startedAt: true,
      pausedAt: true,
      pausedMs: true,
      voices: { where: { userId }, select: { id: true } },
    },
  });
  if (!r) return null;
  const voiceId = r.voices[0]?.id ?? null;
  return {
    voiceId,
    paused: r.pausedAt !== null,
    sinceMs: lessonTime(r),
    mine:
      r.authorId === userId && voiceId
        ? { id: r.id, voiceId, sinceMs: lessonTime(r), paused: r.pausedAt !== null }
        : null,
  };
}

async function sayInCall(room: string, attendeeId: string, voiceId: string | null) {
  await roomService()
    ?.updateParticipant(room, attendeeId, { attributes: { keep: voiceId ?? "" } })
    .catch(() => undefined);
}

/**
 * Someone says yes, or takes it back. Taking it back deletes what was kept of their voice. The
 * media server tells the browser that keeps the lesson; nobody can say it for somebody else.
 */
export async function setVoice(
  meeting: Pick<Meeting, "id">,
  who: { attendeeId: string; userId: string },
  on: boolean,
): Promise<{ voiceId: string | null } | "over" | "full"> {
  const prisma = db();
  const replay = await prisma.lessonReplay.findFirst({
    where: { meetingId: meeting.id, state: "live" },
    select: { id: true, authorId: true },
  });
  if (!replay || replay.authorId === who.userId) return "over";
  const room = roomName(meeting.id, null);
  if (!on) {
    // First nothing new, then nothing at all.
    await sayInCall(room, who.attendeeId, null);
    await prisma.replayVoice.deleteMany({ where: { replayId: replay.id, userId: who.userId } });
    return { voiceId: null };
  }
  if ((await prisma.replayVoice.count({ where: { replayId: replay.id } })) >= MAX_VOICES)
    return "full";
  const voice = await prisma.replayVoice.upsert({
    where: { replayId_userId: { replayId: replay.id, userId: who.userId } },
    create: { id: randomUUID(), replayId: replay.id, userId: who.userId },
    update: {},
    select: { id: true },
  });
  await sayInCall(room, who.attendeeId, voice.id);
  return { voiceId: voice.id };
}

export type SoundAnswer = "ok" | "gone" | "full" | "bad";

/** One piece of one voice, from the browser that keeps the lesson. Sent twice, it is kept once. */
export async function addSound(
  replayId: string,
  authorId: string,
  piece: { voiceId: string; run: number; seq: number; data: Uint8Array },
): Promise<SoundAnswer> {
  const prisma = db();
  const voice = await prisma.replayVoice.findFirst({
    where: {
      id: piece.voiceId,
      replayId,
      replay: {
        authorId,
        OR: [
          { state: "live" },
          { state: "ending", endedAt: { gt: new Date(Date.now() - LATE_SOUND_MS) } },
        ],
      },
    },
    select: { sizeBytes: true },
  });
  if (!voice) return "gone";
  if (piece.run > MAX_REPLAY_MS) return "full";
  if (voice.sizeBytes + piece.data.length > MAX_VOICE_BYTES) return "full";
  if (piece.seq === 0 && !isWebm(piece.data)) return "bad";
  try {
    const { count } = await prisma.replayPart.createMany({
      data: [
        {
          id: randomUUID(),
          replayId,
          voiceId: piece.voiceId,
          kind: "sound_raw",
          run: piece.run,
          seq: piece.seq,
          data: Buffer.from(piece.data),
        },
      ],
      skipDuplicates: true,
    });
    if (count > 0)
      await prisma.replayVoice.updateMany({
        where: { id: piece.voiceId },
        data: { sizeBytes: { increment: piece.data.length } },
      });
    await prisma.lessonReplay.updateMany({
      where: { id: replayId, state: "live" },
      data: { beatAt: new Date() },
    });
    return "ok";
  } catch (error) {
    // They took their voice back at this very moment.
    if ((error as { code?: string }).code === "P2003") return "gone";
    throw error;
  }
}

const isWebm = (b: Uint8Array) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;

/** The browser is still there, also while nobody speaks. False when the lesson is not kept now. */
export async function beat(replayId: string, authorId: string): Promise<boolean> {
  const { count } = await db().lessonReplay.updateMany({
    where: { id: replayId, authorId, state: "live" },
    data: { beatAt: new Date() },
  });
  return count > 0;
}

/**
 * Nothing is kept until it goes on: not the whiteboard, no voice, no words. Only for whoever keeps
 * the lesson. Asked twice, it answers the same. Null when there is no such lesson, or when the
 * whiteboard could not be paused as well.
 */
export async function pauseLesson(
  meetingId: string,
  authorId: string,
  on: boolean,
  tell: (at: { paused: boolean; sinceMs: number }) => Promise<void>,
): Promise<{ sinceMs: number } | null> {
  const prisma = db();
  const change = (pause: boolean) =>
    pause
      ? prisma.$executeRaw`
          UPDATE lesson_replay SET "pausedAt" = now() AT TIME ZONE 'UTC'
          WHERE "meetingId" = ${meetingId} AND "authorId" = ${authorId} AND state = 'live'
            AND "pausedAt" IS NULL`
      : prisma.$executeRaw`
          UPDATE lesson_replay
          SET "pausedMs" = "pausedMs"
                + round(extract(epoch FROM (now() AT TIME ZONE 'UTC') - "pausedAt") * 1000)::int,
              "pausedAt" = NULL
          WHERE "meetingId" = ${meetingId} AND "authorId" = ${authorId} AND state = 'live'
            AND "pausedAt" IS NOT NULL`;
  const changed = (await change(on)) > 0;
  const r = await prisma.lessonReplay.findFirst({
    where: { meetingId, authorId, state: "live" },
    select: { startedAt: true, pausedAt: true, pausedMs: true },
  });
  if (!r || (r.pausedAt !== null) !== on) return null;
  const sinceMs = lessonTime(r);
  // People hear that it goes on before anything is kept again.
  if (!on) await tell({ paused: false, sinceMs });
  if (!(await tellBoard(meetingId)) && on) {
    if (changed) await change(false);
    await tellBoard(meetingId);
    return null;
  }
  if (on) await tell({ paused: true, sinceMs });
  return { sinceMs };
}

/** What somebody said, as text their own browser made, while their voice is kept. */
export async function addWords(meetingId: string, userId: string, text: string): Promise<void> {
  await db().$executeRaw`
    UPDATE replay_voice v
    SET words = v.words || jsonb_build_array(jsonb_build_object(
      't', GREATEST(0, round(extract(epoch FROM (now() AT TIME ZONE 'UTC') - r."startedAt") * 1000)
                          - r."pausedMs"),
      'text', ${text}::text))
    FROM lesson_replay r
    WHERE r.id = v."replayId" AND r."meetingId" = ${meetingId} AND r.state = 'live'
      AND r."pausedAt" IS NULL AND v."userId" = ${userId} AND jsonb_array_length(v.words) < ${MAX_PHRASES}`;
}

/** A moment to come back to, marked during the lesson by someone who can open it afterwards. */
export async function markNow(meetingId: string, userId: string): Promise<boolean> {
  const r = await db().lessonReplay.findFirst({
    where: { meetingId, state: "live", pausedAt: null },
    select: { id: true, startedAt: true, pausedAt: true, pausedMs: true },
  });
  if (!r) return false;
  const marks = await db().replayMark.count({ where: { replayId: r.id, userId } });
  if (marks >= MAX_MARKS) return false;
  await db().replayMark.create({
    data: {
      id: randomUUID(),
      replayId: r.id,
      userId,
      // People press it just after what they mean.
      atMs: Math.max(0, lessonTime(r) - 8000),
    },
  });
  return true;
}
export const MAX_MARKS = 200;

/**
 * Nothing more is kept from this moment on. Part of ending a recording, a call or a session, so it
 * takes their transaction. A browser that went away earlier was the end of it earlier.
 */
export async function endLesson(tx: Prisma.TransactionClient, meetingId: string) {
  return tx.$executeRaw`
    UPDATE lesson_replay
    SET state = 'ending',
        "endedAt" = LEAST("pausedAt", now() AT TIME ZONE 'UTC', "beatAt" + interval '60 seconds',
                          "startedAt" + interval '3 hours')
    WHERE "meetingId" = ${meetingId} AND state = 'live'`;
}

/** After endLesson: the sync server writes down the last strokes, and nobody's voice is asked for. */
export async function lessonEnded(meetingId: string) {
  await tellBoard(meetingId);
  // Also who came in the moment it began. It ends all the same if the media server does not answer.
  const last = await db().lessonReplay.findFirst({
    where: { meetingId, state: "ending" },
    orderBy: { startedAt: "desc" },
    select: { id: true },
  });
  if (last)
    await rememberPeople(meetingId, last.id).catch((error: unknown) =>
      log("warn", "replay_people_unknown", { error: errorText(error) }),
    );
  const voices = await db().replayVoice.findMany({
    where: { replay: { meetingId, state: "ending" } },
    select: { userId: true },
  });
  const people = await db().meetingAttendee.findMany({
    where: { meetingId, userId: { in: voices.map((v) => v.userId) } },
    select: { id: true },
  });
  await Promise.all(people.map((p) => sayInCall(roomName(meetingId, null), p.id, null)));
}

/** Lessons whose browser went away, or that reached three hours. */
export async function lostLessons(now = new Date()): Promise<Meeting[]> {
  return db().meeting.findMany({
    where: {
      recordingKind: "lesson",
      recordingSince: { not: null },
      replays: {
        some: {
          state: "live",
          OR: [
            { beatAt: { lt: new Date(now.getTime() - LOST_AFTER_MS) } },
            { startedAt: { lt: new Date(now.getTime() - MAX_REPLAY_MS) } },
          ],
        },
      },
    },
    take: 100,
  });
}
