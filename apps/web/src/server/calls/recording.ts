import "server-only";
import { randomUUID } from "node:crypto";
import type { Meeting, MeetingAttendee } from "@/generated/prisma/client";
import { db } from "../db";
import {
  endLesson,
  lessonEnded,
  lostLessons,
  openLesson,
  pauseLesson,
  type MyLesson,
} from "../replay/live";
import type { Series } from "../meetings/series";
import { roomService, serverMessage } from "./media";
import { allRooms } from "./rules";

/**
 * Recording notices (REC-03, PRIV-07, D-035). The recording itself is made in the recorder's
 * browser and saved on their device; the server only keeps who recorded and when, tells
 * everyone in every room, and tells people before they join.
 *
 * A lesson that is kept for a replay (D-096) uses the same notice, so there is never more than one
 * of the two.
 */

export type RecordingKind = "local" | "lesson";
export const recordingKind = (m: Pick<Meeting, "recordingKind">): RecordingKind =>
  m.recordingKind === "lesson" ? "lesson" : "local";

/** Recordings left "on" longer than this (a crashed browser) are closed by the jobs tick. */
export const RECORDING_STALE_HOURS = 12;

async function tellEveryone(meeting: Meeting, message: Record<string, unknown>) {
  const rooms = roomService();
  if (!rooms) return;
  await Promise.all(
    allRooms(meeting.id, meeting.breakoutCount).map((r) => serverMessage(rooms, r, message)),
  );
}

export async function startRecording(
  meeting: Meeting,
  by: Pick<MeetingAttendee, "id" | "userId" | "displayName">,
  kind: RecordingKind = "local",
): Promise<"started" | "busy"> {
  const prisma = db();
  // Only one recording at a time; claim it atomically so two hosts cannot both start.
  const claimed = await prisma.meeting.updateMany({
    where: { id: meeting.id, recordingSince: null },
    data: { recordingSince: new Date(), recordingBy: by.displayName, recordingKind: kind },
  });
  if (claimed.count === 0) return "busy";
  await prisma.meetingRecording.create({
    data: {
      id: randomUUID(),
      meetingId: meeting.id,
      attendeeId: by.id,
      userId: by.userId,
      name: by.displayName,
      kind,
    },
  });
  await tellEveryone(meeting, { t: "rec", on: true, by: by.displayName, kind });
  return "started";
}

/** Everyone is told first; the whiteboard and the voice of whoever keeps it are kept after that. */
export async function startLesson(
  meeting: Meeting & Series & { classroom?: { name?: string } | null },
  by: Pick<MeetingAttendee, "id" | "displayName"> & { userId: string },
): Promise<MyLesson | "busy"> {
  if ((await startRecording(meeting, by, "lesson")) === "busy") return "busy";
  try {
    return await openLesson(meeting, by.userId);
  } catch (error) {
    await stopRecording(meeting);
    throw error;
  }
}

/** A private moment: everyone sees that nothing is kept, and that it goes on. */
export const holdLesson = (meeting: Meeting, userId: string, on: boolean) =>
  pauseLesson(meeting.id, userId, on, (at) => tellEveryone(meeting, { t: "rec_paused", ...at }));

export async function stopRecording(meeting: Meeting, now = new Date()) {
  const lesson = await db().$transaction(async (tx) => {
    await tx.meetingRecording.updateMany({
      where: { meetingId: meeting.id, endedAt: null },
      data: { endedAt: now },
    });
    await tx.meeting.update({
      where: { id: meeting.id },
      data: { recordingSince: null, recordingBy: null },
    });
    return endLesson(tx, meeting.id);
  });
  if (lesson) await lessonEnded(meeting.id);
  await tellEveryone(meeting, { t: "rec", on: false, by: "" });
}

/** Close recordings whose browser went away without saying so. */
export async function closeStaleRecordings(now = new Date()) {
  const stale = await db().meeting.findMany({
    where: { recordingSince: { lt: new Date(now.getTime() - RECORDING_STALE_HOURS * 3600_000) } },
    take: 100,
  });
  const lost = await lostLessons(now);
  for (const m of [...stale, ...lost]) await stopRecording(m, now);
  return stale.length + lost.length;
}
