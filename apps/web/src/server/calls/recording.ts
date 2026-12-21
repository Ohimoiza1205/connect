import "server-only";
import { randomUUID } from "node:crypto";
import type { Meeting, MeetingAttendee } from "@/generated/prisma/client";
import { db } from "../db";
import { roomService, serverMessage } from "./media";
import { allRooms } from "./rules";

/**
 * Recording notices (REC-03, PRIV-07, D-035). The recording itself is made in the recorder's
 * browser and saved on their device; the server only keeps who recorded and when, tells
 * everyone in every room, and tells people before they join.
 */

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
): Promise<"started" | "busy"> {
  const prisma = db();
  // Only one recording at a time; claim it atomically so two hosts cannot both start.
  const claimed = await prisma.meeting.updateMany({
    where: { id: meeting.id, recordingSince: null },
    data: { recordingSince: new Date(), recordingBy: by.displayName },
  });
  if (claimed.count === 0) return "busy";
  await prisma.meetingRecording.create({
    data: {
      id: randomUUID(),
      meetingId: meeting.id,
      attendeeId: by.id,
      userId: by.userId,
      name: by.displayName,
    },
  });
  await tellEveryone(meeting, { t: "rec", on: true, by: by.displayName });
  return "started";
}

export async function stopRecording(meeting: Meeting, now = new Date()) {
  const prisma = db();
  await prisma.meetingRecording.updateMany({
    where: { meetingId: meeting.id, endedAt: null },
    data: { endedAt: now },
  });
  await prisma.meeting.update({
    where: { id: meeting.id },
    data: { recordingSince: null, recordingBy: null },
  });
  await tellEveryone(meeting, { t: "rec", on: false, by: "" });
}

/** Close recordings whose browser went away without saying so. */
export async function closeStaleRecordings(now = new Date()) {
  const stale = await db().meeting.findMany({
    where: { recordingSince: { lt: new Date(now.getTime() - RECORDING_STALE_HOURS * 3600_000) } },
    take: 100,
  });
  for (const m of stale) await stopRecording(m, now);
  return stale.length;
}
